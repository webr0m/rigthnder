import { useEffect, useRef } from 'react';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { api } from './api';
import { startPresence } from './app-presence.mjs';

export function useAppPresence(user, screen) {
  const controller = useRef(null);
  const screenRef = useRef(screen);
  screenRef.current = screen;
  useEffect(() => {
    if (!user?.id || user.demo) return;
    let disposed = false;
    let listener;
    const presence = startPresence({
      send: (body) => api('/activity/presence', { method: 'POST', body, keepalive: true }),
      platform: Capacitor.getPlatform(),
      screen: screenRef.current,
      visible: document.visibilityState !== 'hidden',
      // Native state is confirmed before claiming foreground activity.
      active: !Capacitor.isNativePlatform(),
    });
    controller.current = presence;
    const visibility = () => presence.setVisible(document.visibilityState !== 'hidden');
    const hide = () => presence.setVisible(false);
    const show = () => visibility();
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', hide);
    window.addEventListener('pageshow', show);
    if (Capacitor.isNativePlatform()) {
      App.addListener('appStateChange', ({ isActive }) => presence.setActive(isActive))
        .then(async (handle) => {
          if (disposed) return handle.remove();
          listener = handle;
          const state = await App.getState();
          if (!disposed) presence.setActive(state.isActive);
        })
        .catch(() => {});
    }
    return () => {
      disposed = true;
      presence.stop();
      controller.current = null;
      listener?.remove();
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', hide);
      window.removeEventListener('pageshow', show);
    };
  }, [user?.id, user?.demo]);
  useEffect(() => {
    controller.current?.setScreen(screen);
  }, [screen]);
}
