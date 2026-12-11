export async function securityJson(send, url, options, timeoutMs = 8000, maxBytes = 16384) {
  const controller = new AbortController();
  let timer;
  const work = (async () => {
    const response = await send(url, { ...options, redirect: 'error', signal: controller.signal });
    if (!response.ok) throw Error('Security service unavailable');
    const chunks = [];
    let length = 0;
    const reader = response.body.getReader();
    try {
      while (true) {
        const { done, value } = await reader.read();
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
          reject(Error('Security service timeout'));
        }, timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}
