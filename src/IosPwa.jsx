import React, { useEffect, useState } from 'react';
import { t } from './locale.mjs';
import './ios-pwa.css';
import { isIosDevice } from './ios-pwa.mjs';
import { GOOGLE_PLAY_LISTING } from './play-links.mjs';
import IosInstallButton from './IosInstallButton';

export default function IosPwa({ children }) {
  const [standalone, setStandalone] = useState(
    () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches,
  );
  useEffect(() => {
    if (!isIosDevice()) return;
    const display = matchMedia('(display-mode: standalone)');
    const update = () => setStandalone(navigator.standalone === true || display.matches);
    display.addEventListener('change', update);
    if ('serviceWorker' in navigator)
      navigator.serviceWorker
        .register('/push-sw.js', { scope: '/', updateViaCache: 'none' })
        .catch(() => {});
    return () => display.removeEventListener('change', update);
  }, []);
  if (!isIosDevice())
    return (
      <main className="boot">
        <h1>OnlyFachos</h1>
        <p>{t('Esta versión está disponible para iPhone y iPad.')}</p>
        <a className="button" href={GOOGLE_PLAY_LISTING}>
          {t('Descargar en Google Play')}
        </a>
        <a href="/">{t('Volver a la portada')}</a>
      </main>
    );
  return (
    <>
      {!standalone && (
        <aside className="pwa-install">
          <IosInstallButton href={'/ios/' + location.search} />
        </aside>
      )}
      {children}
    </>
  );
}
