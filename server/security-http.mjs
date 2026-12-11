const serviceFailure = (message, kind) =>
  Object.assign(Error(message), { securityFailure: kind });

export async function securityJson(send, url, options, timeoutMs = 8000, maxBytes = 16384) {
  const controller = new AbortController();
  let timer;
  const work = (async () => {
    let response;
    try {
      response = await send(url, { ...options, redirect: 'error', signal: controller.signal });
    } catch {
      throw serviceFailure('Security service unavailable', 'unavailable');
    }
    if (!response.ok)
      throw serviceFailure(
        'Security service unavailable',
        response.status >= 500 || [408, 429].includes(response.status)
          ? 'unavailable'
          : 'invalid-response',
      );
    const chunks = [];
    let length = 0;
    const reader = response.body.getReader();
    try {
      while (true) {
        let chunk;
        try {
          chunk = await reader.read();
        } catch {
          throw serviceFailure('Security response interrupted', 'unavailable');
        }
        const { done, value } = chunk;
        if (done) break;
        length += value.byteLength;
        if (length > maxBytes) throw Error('Security response too large');
        chunks.push(Buffer.from(value));
      }
      return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } finally {
      reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  })();
  try {
    return await Promise.race([
      work,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(serviceFailure('Security service timeout', 'unavailable'));
        }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}
