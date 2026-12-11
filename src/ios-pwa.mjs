export const isIosPwaPath = (path = globalThis.location?.pathname || '') => /^\/ios\/?$/.test(path);
export function isIosDevice(device = globalThis.navigator) {
  const agent = device?.userAgent || '';
  if (/Android|Windows|Linux/i.test(agent)) return false;
  return (
    /iPhone|iPad|iPod/i.test(agent) ||
    (/Macintosh|MacIntel/i.test(agent + ' ' + device?.platform) && device?.maxTouchPoints > 1)
  );
}
