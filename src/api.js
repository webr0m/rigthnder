import { Capacitor } from '@capacitor/core';
import { t } from './locale.mjs';
import { createSessionStore } from './session-store.mjs';
import { createApiClient, revokeSession } from './api-client.mjs';
import { isIosPwaPath, isIosDevice } from './ios-pwa.mjs';
export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const native = Capacitor.isNativePlatform();
// The public demo has a memory-only bearer and omits cookies: opening it cannot
// replace or log out an existing account in another tab.
const publicDemo = !native && /^\/demo\/?$/.test(location.pathname);
let sessionGeneration = 0;
const sessionKey = 'onlyfachos-session:' + API_URL;
const secureStorage = async () => import('@aparajita/capacitor-secure-storage');
const sessions = createSessionStore({
  native: native || publicDemo,
  storage: publicDemo
    ? { get: async () => null, set: async () => {}, remove: async () => {} }
    : {
        get: async () => (await secureStorage()).SecureStorage.get(sessionKey, false, false),
        set: async (value) => {
          const { SecureStorage, KeychainAccess } = await secureStorage();
          await SecureStorage.set(
            sessionKey,
            value,
            false,
            false,
            KeychainAccess.whenUnlockedThisDeviceOnly,
          );
        },
        remove: async () => (await secureStorage()).SecureStorage.remove(sessionKey, false),
      },
});
export const restoreToken = () => sessions.restore();
export const setToken = async (token, policy) => {
  sessionGeneration++;
  try {
    if (token) await sessions.save(token, policy);
    else await sessions.clear();
  } catch {
    throw Error(
      t('No pudimos actualizar el acceso guardado de este dispositivo. Inténtalo otra vez.'),
    );
  }
};
export const api = createApiClient({
  fetch: (url, options) =>
    fetch(url, {
      ...options,
      headers: {
        ...options.headers,
        ...(isIosPwaPath() && isIosDevice()
          ? { 'X-OnlyFachos-PWA': 'ios', 'X-OnlyFachos-iPad': String(navigator.maxTouchPoints > 1) }
          : {}),
      },
    }),
  baseUrl: API_URL,
  native: native || publicDemo,
  sessions,
  generation: () => sessionGeneration,
  translate: t,
  expired: () => {
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('onlyfachos:auth-expired'));
  },
});
export async function logoutSession(allDevices = false) {
  await revokeSession(
    (path, options) => api(allDevices ? '/auth/logout-all' : path, options),
    () => setToken(''),
    t,
  );
}
