import React, { useEffect, useState, useRef } from 'react';
import { api } from './api';
import { t } from './locale.mjs';

export default function AdverticaBanner({ visible }) {
  const [enabled, setEnabled] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const frame = useRef(null);
  useEffect(() => {
    if (!visible) return;
    setFailed(false);
    const timeout = setTimeout(() => setFailed(true), 25000);
    const message = (event) => {
      if (
        event.source !== frame.current?.contentWindow ||
        event.data?.type !== 'onlyfachos:advertica'
      )
        return;
      if (['loaded', 'failed'].includes(event.data.status)) {
        clearTimeout(timeout);
        setFailed(event.data.status === 'failed');
      }
    };
    window.addEventListener('message', message);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener('message', message);
    };
  }, [visible, attempt]);
  useEffect(() => {
    if (!visible) return;
    let current = true;
    api('/pwa/ads')
      .then((data) => {
        if (current) setEnabled(data.enabled);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [visible]);
  if (!visible || !enabled) return null;
  return (
    <aside className="advertica-banner" aria-label={t('Publicidad')}>
      <small>{t('Publicidad')}</small>
      <iframe
        ref={frame}
        key={attempt}
        title={t('Publicidad de Advertica')}
        src="/ios/advertica"
        referrerPolicy="no-referrer"
        sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
        onError={() => setFailed(true)}
      />
      {failed && (
        <div role="status" className="advertica-status">
          <p>
            {t(
              'No se pudo cargar el anuncio. Comprueba tu conexión y, si usas un bloqueador, permite anuncios en OnlyFachos.',
            )}
          </p>
          <button type="button" className="text-link" onClick={() => setAttempt((n) => n + 1)}>
            {t('Reintentar anuncio')}
          </button>
        </div>
      )}
    </aside>
  );
}
