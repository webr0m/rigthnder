import React, { useEffect, useState } from 'react';
import { api } from './api';
import { t } from './locale.mjs';

export default function PhotoReviewNotice({ user, onEdit }) {
  const [state, setState] = useState(user.photoReview);
  useEffect(() => {
    setState(user.photoReview);
    if (user.demo) return;
    let alive = true, running = false;
    async function load() {
      if (running || document.visibilityState === 'hidden') return;
      running = true;
      try {
        const status = await api('/me/photo-review');
        if (alive) setState(status);
      } catch { /* Keep the last observed state; never claim approval on failure. */ }
      finally { running = false; }
    }
    load();
    const timer = setInterval(load, 30_000);
    document.addEventListener('visibilitychange', load);
    return () => { alive = false; clearInterval(timer); document.removeEventListener('visibilitychange', load); };
  }, [user.id, user.demo, user.photoReview]);
  if (user.demo || !state || !(state.pending || state.review || state.rejected)) return null;
  return <section className="beta-panel" role="status">
    <h3>{t('Revisión de tus fotos')}</h3>
    {state.pending > 0 && <p>{t('Hay fotos pendientes de comprobar con el detector privado. Aún no están aprobadas.')}</p>}
    {(state.review > 0 || state.rejected > 0) && <p>{t('Algunas fotos están ocultas públicamente por revisión de contenido. Tus originales se conservan al editar. Puedes reemplazarlas o contactar con soporte.')}</p>}
    <button className="text-link" onClick={onEdit}>{t('Revisar mis fotos')}</button>
  </section>;
}
