import React, { useEffect, useState } from 'react';
import { adminApi } from './api.mjs';

const labels = {
  pending: 'Pendiente de análisis', processing: 'Analizando', approved: 'Aprobada',
  rejected: 'Oculta por rechazo', review: 'Requiere revisión',
  ready: 'Detector disponible y política coincidente', unknown: 'Sin comprobación reciente',
  unavailable: 'Detector no disponible; se reintentará', 'not-configured': 'Detector sin configurar',
  'invalid-response': 'Revisar autenticación o protocolo', 'policy-mismatch': 'Las políticas no coinciden',
};
const date = (value) => value ? new Date(value).toLocaleString('es') : 'Sin comprobar';
function ProofFields({ mfaEnabled }) {
  return <>
    <label>Tu contraseña administrativa
      <input name="password" type="password" required maxLength={128} autoComplete="current-password" />
    </label>
    {mfaEnabled && <label>Código nuevo del autenticador o de recuperación
      <input name="code" type="password" required maxLength={64} autoComplete="one-time-code" />
    </label>}
  </>;
}
function Review({ review, mfaEnabled, onSaved }) {
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function inspect(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    event.currentTarget.reset();
    setBusy(true); setError('');
    try {
      setPreview(await adminApi('/photo-reviews/' + review.id + '/preview', { method: 'POST', body }));
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function decide(event) {
    event.preventDefault();
    const verdict = event.nativeEvent.submitter?.value;
    if (!verdict) return;
    if (!window.confirm(verdict === 'approved'
      ? '¿Aprobar esta foto para el perfil público? No verifica identidad ni edad.'
      : '¿Mantener esta foto oculta públicamente? El original y la cuenta se conservan.')) return;
    const body = { ...Object.fromEntries(new FormData(event.currentTarget)), verdict, version: preview.version };
    event.currentTarget.reset();
    setBusy(true); setError('');
    try {
      await adminApi('/photo-reviews/' + review.id + '/decision', { method: 'POST', body });
      setPreview(null);
      onSaved();
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  return <article className="panel">
    <h3>{review.name} · {labels[review.status]}</h3>
    <p>ID de usuario: <code>{review.userId}</code> · {review.source === 'manual' ? 'Decisión humana' : 'Revisión automática'}</p>
    <p>Último análisis: {date(review.checkedAt)} · {review.attempts} intentos · {review.policy}</p>
    {review.lastError && <p className="muted">{labels[review.lastError] || 'Pendiente de reintento'} · próximo: {date(review.nextAttemptAt)}</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {!preview ? <details>
      <summary>Inspeccionar foto en privado (acceso auditado)</summary>
      <p>Solo se carga al confirmar. No se envía a otros servicios.</p>
      <form onSubmit={inspect}>
        <ProofFields mfaEnabled={mfaEnabled} />
        <button disabled={busy}>Consultar foto</button>
      </form>
    </details> : <>
      <button onClick={() => setPreview(null)}>Ocultar vista privada</button>
      <img className="photo-review-image" src={preview.image} alt="Foto del perfil para revisión privada" />
      <p>El detector solo evalúa contenido explícito; no verifica identidad ni edad.
        Si activaste 2FA, usa un código nuevo para decidir, distinto al de la consulta.</p>
      <form onSubmit={decide}>
        <label>Motivo de la decisión (sin copiar datos personales)
          <textarea name="reason" required minLength={5} maxLength={300} />
        </label>
        <ProofFields mfaEnabled={mfaEnabled} />
        <div className="toolbar">
          <button className="primary" value="approved" disabled={busy}>Aprobar foto</button>
          <button className="danger" value="rejected" disabled={busy}>Mantener oculta</button>
        </div>
      </form>
    </>}
  </article>;
}
export default function PhotoReviews({ mfaEnabled }) {
  const [filter, setFilter] = useState('attention');
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [healthBusy, setHealthBusy] = useState(false);
  const [queueBusy, setQueueBusy] = useState(false);
  const refresh = () => setRevision((value) => value + 1);
  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    setData(null); setError('');
    adminApi('/photo-reviews?' + new URLSearchParams({ status: filter, offset }), { signal: controller.signal })
      .then((result) => { if (alive) setData(result); })
      .catch((e) => { if (alive) setError(e.message); });
    return () => { alive = false; controller.abort(); };
  }, [filter, offset, revision]);
  async function health() {
    setHealthBusy(true); setError('');
    try {
      const result = await adminApi('/photo-reviews/service', { method: 'POST', body: {} });
      setNotice(labels[result.code] || 'No se pudo comprobar el detector');
      refresh();
    } catch (e) { setError(e.message); }
    finally { setHealthBusy(false); }
  }
  async function queue(event) {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(event.currentTarget));
    const { userId, ...body } = input;
    event.currentTarget.reset();
    setQueueBusy(true); setError('');
    try {
      const result = await adminApi('/users/' + encodeURIComponent(userId) + '/photo-review', { method: 'POST', body });
      setNotice(`${result.queued} foto(s) actuales en cola. Las decisiones humanas previas se respetan.`);
      refresh();
    } catch (e) { setError(e.message); }
    finally { setQueueBusy(false); }
  }
  return <>
    <div className="section-heading">
      <div><h2>Revisión de fotos · mini PC privado</h2>
        <p>Reintentos persistentes de registros sin análisis. No bloquean el alta ni borran originales.</p></div>
      <button disabled={healthBusy} onClick={health}>Comprobar detector privado</button>
      <button onClick={refresh}>Actualizar cola</button>
    </div>
    {error && <p className="error" role="alert">{error}</p>}
    {notice && <p className="notice" role="status">{notice}</p>}
    {data && <section className="panel">
      <p>{data.configured ? 'Conexión configurada' : 'Conexión no configurada'} · {data.policy}</p>
      <p>{labels[data.worker.last_health_code] || 'Sin comprobar'} · {date(data.worker.last_health_at)}</p>
      <p>Pendientes: {data.counts.pending || 0} · Analizando: {data.counts.processing || 0} ·
        Por revisar: {data.counts.review || 0} · Ocultas: {data.counts.rejected || 0} · Aprobadas: {data.counts.approved || 0}</p>
      <p className="muted">Comprobación por lotes pequeños cada {data.worker.intervalSeconds} segundos.
        Las caídas usan espera creciente; no se consideran aprobaciones.</p>
    </section>}
    <section className="panel">
      <details><summary>Reanalizar las fotos actuales de una cuenta concreta</summary>
        <p>No escanea otras cuentas ni reabre decisiones humanas. Las fotos ocultas siguen así hasta una aprobación.</p>
        <form onSubmit={queue}>
          <label>ID exacto del usuario<input name="userId" required maxLength={80} /></label>
          <label>Motivo<textarea name="reason" required minLength={5} maxLength={300} /></label>
          <ProofFields mfaEnabled={mfaEnabled} />
          <button disabled={queueBusy}>Añadir fotos actuales a la cola</button>
        </form>
      </details>
    </section>
    <label>Estado de las fotos
      <select value={filter} onChange={(e) => { setFilter(e.target.value); setOffset(0); }}>
        <option value="attention">Requieren decisión humana</option>
        <option value="all">Todos los estados</option>
        {['pending', 'processing', 'review', 'rejected', 'approved'].map((status) =>
          <option value={status} key={status}>{labels[status]}</option>)}
      </select>
    </label>
    {!data && !error && <p role="status">Cargando revisiones…</p>}
    {data?.reviews.map((review) => <Review key={review.id + ':' + revision} review={review}
      mfaEnabled={mfaEnabled} onSaved={() => { setNotice('Decisión guardada y auditada.'); refresh(); }} />)}
    {data && <>
      {data.reviews.length === 0 && <p className="panel">No hay fotos con este estado.</p>}
      <div className="pager">
        <span>{data.total} revisiones</span>
        <button disabled={!offset} onClick={() => setOffset(Math.max(0, offset - data.limit))}>Anterior</button>
        <button disabled={offset + data.limit >= data.total} onClick={() => setOffset(offset + data.limit)}>Siguiente</button>
      </div>
    </>}
  </>;
}
