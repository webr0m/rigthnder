import React, { useEffect, useRef, useState } from 'react';
import { api } from './api';
import { t } from './locale.mjs';
import { referenceQuality } from '../server/reference-rules.mjs';
import './references.css';

export default function ReferenceModeration() {
  const [status, setStatus] = useState('pending'),
    [data, setData] = useState(null),
    [offset, setOffset] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [reasons, setReasons] = useState({}),
    [revision, setRevision] = useState(0);
  const flight = useRef(false);
  useEffect(() => {
    let alive = true;
    setData(null);
    setError('');
    api('/moderation/references?status=' + status + '&offset=' + offset)
      .then((d) => {
        if (alive) setData(d);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, [status, offset, revision]);
  async function decide(item, next) {
    if (flight.current) return;
    flight.current = true;
    setBusy(true);
    setError('');
    try {
      await api('/moderation/references/' + item.id, {
        method: 'PATCH',
        body: { status: next, reason: reasons[item.id] || '' },
      });
      setRevision((n) => n + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <section className="moderation-card reference-review">
      <h2>{t('Frases de referencias')}</h2>
      <p>
        {t(
          'Revisa que sean positivas y que no incluyan insultos, datos de contacto, contenido sexual ni información sobre citas o rechazos. Las cualidades ya son visibles.',
        )}
      </p>
      <label>
        {t('Estado')}
        <select
          disabled={busy}
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setOffset(0);
          }}
        >
          {[
            ['pending', 'Pendientes'],
            ['approved', 'Aprobadas'],
            ['rejected', 'No aprobadas'],
          ].map(([key, label]) => (
            <option key={key} value={key}>
              {t(label)}
            </option>
          ))}
        </select>
      </label>
      {!data && !error && <p role="status">{t('Cargando…')}</p>}
      {data?.references.map((item) => (
        <article className="reference-card" key={item.id}>
          <h3>
            {item.authorName} → {item.targetName}
          </h3>
          <p className="hint">{t(item.anonymous ? 'Anónima' : 'Con mi nombre')}</p>
          <blockquote>“{item.text}”</blockquote>
          <div className="reference-tags">
            {item.qualities.map((q) => (
              <span key={q}>{t(referenceQuality(q, item.targetGender))}</span>
            ))}
          </div>
          <label>
            {t('Motivo de la decisión')}
            <textarea
              value={reasons[item.id] || ''}
              maxLength={500}
              onChange={(e) => setReasons((v) => ({ ...v, [item.id]: e.target.value }))}
            />
          </label>
          <div className="moderation-actions">
            <button
              className="button"
              disabled={busy || (reasons[item.id] || '').trim().length < 3 || status === 'approved'}
              onClick={() => decide(item, 'approved')}
            >
              {t('Aprobar frase')}
            </button>
            <button
              className="button secondary"
              disabled={busy || (reasons[item.id] || '').trim().length < 3 || status === 'rejected'}
              onClick={() => decide(item, 'rejected')}
            >
              {t('No aprobar frase')}
            </button>
          </div>
        </article>
      ))}
      {data && !data.references.length && <p>{t('No hay frases en este estado.')}</p>}
      <div className="moderation-toolbar">
        <button
          className="button secondary"
          disabled={busy || offset === 0}
          onClick={() => setOffset((v) => Math.max(0, v - 30))}
        >
          {t('Anterior')}
        </button>
        <button
          className="button secondary"
          disabled={busy || !data?.more}
          onClick={() => setOffset((v) => v + 30)}
        >
          {t('Siguiente')}
        </button>
        <button className="text-link" disabled={busy} onClick={() => setRevision((v) => v + 1)}>
          {t('Actualizar')}
        </button>
      </div>
      {error && <p role="alert">{t(error)}</p>}
    </section>
  );
}
