let csrf = '';
export function setAdminCsrf(value) {
  csrf = value || '';
}
export async function adminApi(path, { body, method = 'GET', signal } = {}) {
  const response = await fetch('/api/admin' + path, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    signal: signal || AbortSignal.timeout(20_000),
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(method !== 'GET' ? { 'X-Admin-CSRF': csrf } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json();
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('admin-session-expired'));
    throw Object.assign(Error(data.error || 'No se pudo completar la solicitud.'), {
      status: response.status,
    });
  }
  return data;
}
