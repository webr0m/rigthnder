import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Activity,
  Users,
  MessageCircle,
  ShieldCheck,
  LogOut,
  RefreshCw,
  Search,
  ArrowLeft,
  Trash2,
  KeyRound,
  LayoutDashboard,
  ClipboardList,
  Radio,
  Sun,
  Moon,
  Camera,
} from 'lucide-react';
import { adminApi, setAdminCsrf } from './api.mjs';
import { applyAdminTheme, setAdminTheme, watchSystemTheme } from './theme.mjs';
import MfaSecurity from './MfaSecurity.jsx';
import PhotoReviews from './PhotoReviews.jsx';
import './styles.css';

const number = (value) => new Intl.NumberFormat('es').format(value ?? 0);
const date = (value) =>
  value
    ? new Date(value).toLocaleString('es', { dateStyle: 'medium', timeStyle: 'short' })
    : 'Sin datos';
const labels = {
  active: 'Habilitada',
  suspended: 'Suspendida',
  blocked: 'Bloqueada',
  community: 'Comunidad',
  chat: 'Chats',
  profile: 'Perfil',
  other: 'Otra pantalla',
  login: 'Inicio de sesión',
  summary_view: 'Consulta de estadísticas',
  live_view: 'Consulta de presencia',
  logout: 'Cierre de sesión',
  users_list: 'Consulta de usuarios',
  user_view: 'Consulta de ficha',
  conversations_list: 'Consulta de interacciones',
  account_deleted: 'Cuenta eliminada',
  password_changed: 'Contraseña cambiada',
  password_reset_cli: 'Clave restablecida por operador',
  account_created_cli: 'Administrador creado',
  account_disabled: 'Administrador desactivado',
  reports_list: 'Consulta de denuncias',
  report_evidence_view: 'Consulta de evidencia de denuncia',
  mfa_setup: 'Preparación de segundo factor',
  mfa_enable: 'Segundo factor activado',
  mfa_disable: 'Segundo factor desactivado',
  mfa_recovery_used: 'Código de recuperación utilizado',
  mfa_recovery_regenerated: 'Códigos de recuperación renovados',
  mfa_reset_cli: 'Segundo factor restablecido por operador',
  role_changed_cli: 'Permisos cambiados por operador',
  photo_reviews_list: 'Consulta de revisiones de fotos',
  photo_service_check: 'Comprobación del detector privado',
  photo_review_view: 'Consulta privada de foto',
  photo_review_approved: 'Foto aprobada por operador',
  photo_review_rejected: 'Foto ocultada por operador',
  photo_review_queued: 'Fotos añadidas para reanálisis',
  owner: 'Propietario',
  support: 'Soporte',
  analyst: 'Analítica',
  pending: 'Pendiente',
  reviewing: 'En revisión',
  resolved: 'Resuelta',
  dismissed: 'Descartada',
};
const tabs = [
  ['overview', 'Resumen', LayoutDashboard],
  ['live', 'En vivo', Radio],
  ['users', 'Usuarios', Users],
  ['conversations', 'Interacciones', MessageCircle],
  ['reports', 'Denuncias', ShieldCheck],
  ['photos', 'Fotos', Camera],
  ['audit', 'Auditoría', ClipboardList],
  ['security', 'Seguridad', KeyRound],
];
const fieldLabels = {
  id: 'Identificador',
  email: 'Correo',
  name: 'Nombre',
  birthdate: 'Fecha de nacimiento',
  gender: 'Género',
  city: 'Ciudad declarada',
  occupation: 'Ocupación',
  bio: 'Qué te hace diferente',
  photo: 'Foto principal',
  prompt: 'Pregunta',
  answer: 'Respuesta',
  intention: 'Intención',
  consent_at: 'Aceptación de condiciones',
  created_at: 'Fecha de creación',
  lookingFor: 'Busca',
  values: 'Valores',
  interests: 'Intereses',
  community: 'Datos opcionales del perfil',
  preferences: 'Preferencias',
  emailVerified: 'Correo verificado',
  googleLinked: 'Google vinculado',
  passwordSet: 'Contraseña configurada',
  photos: 'Fotos',
  region: 'Región',
  nationalities: 'Nacionalidades',
  workMode: 'Trabajo/estudios',
  streamers: 'Streamers',
  creators: 'Creadores',
  authors: 'Autores',
  artists: 'Artistas',
  debate: 'Tema de conversación',
  prompts: 'Preguntas de perfil',
  partyStance: 'Relación con partido',
  party: 'Partido',
  years: 'Años',
  current: 'Corriente',
  faith: 'Fe',
  denomination: 'Religión',
  children: 'Hijos',
  languages: 'Idiomas',
  countries: 'Países visitados',
  countryCount: 'Cantidad de países',
  sensitiveConsent: 'Consentimiento de datos sensibles',
  sensitiveConsentAt: 'Fecha de consentimiento sensible',
  completed: 'Perfil opcional completado',
};

function useLoad(path, interval = 0) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!path) {
      setState({ data: null, error: '', loading: false });
      return;
    }
    let alive = true,
      running = false;
    const controller = new AbortController();
    setState({ data: null, error: '', loading: true });
    const load = async () => {
      if (running || document.visibilityState === 'hidden') return;
      running = true;
      try {
        const data = await adminApi(path, {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20_000)]),
        });
        if (alive) setState({ data, error: '', loading: false });
      } catch (error) {
        if (alive) setState((s) => ({ ...s, error: error.message, loading: false }));
      } finally {
        running = false;
      }
    };
    load();
    const timer = interval ? setInterval(load, interval) : null;
    const visible = () => {
      if (document.visibilityState !== 'hidden') load();
    };
    document.addEventListener('visibilitychange', visible);
    return () => {
      alive = false;
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [path, interval, revision]);
  return { ...state, refresh: () => setRevision((v) => v + 1) };
}
function ErrorNotice({ message }) {
  return message ? (
    <p className="error" role="alert">
      {message}
    </p>
  ) : null;
}
function LoadState({ state, children }) {
  if (!state.data)
    return (
      <section className="panel">
        <ErrorNotice message={state.error} />
        {state.loading ? (
          <p role="status">Cargando datos…</p>
        ) : (
          <button onClick={state.refresh}>Reintentar</button>
        )}
      </section>
    );
  return (
    <>
      <ErrorNotice message={state.error} />
      {children(state.data)}
    </>
  );
}
function Metric({ label, value, note }) {
  return (
    <article className="metric">
      <span>{label}</span>
      <strong>{number(value)}</strong>
      {note && <small>{note}</small>}
    </article>
  );
}
function Pager({ data, offset, setOffset }) {
  return (
    <div className="pager">
      <span>
        {number(data.total)} registros · página {Math.floor(offset / data.limit) + 1}
      </span>
      <button disabled={!offset} onClick={() => setOffset(Math.max(0, offset - data.limit))}>
        Anterior
      </button>
      <button
        disabled={offset + data.limit >= data.total}
        onClick={() => setOffset(offset + data.limit)}
      >
        Siguiente
      </button>
    </div>
  );
}
function ThemeToggle({ theme, onToggle }) {
  const next = theme === 'dark' ? 'claro' : 'oscuro';
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={onToggle}
      aria-label={'Cambiar a modo ' + next}
      title={'Modo ' + next}
    >
      {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
}
function Login({ onLogin, theme, onToggleTheme }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = event.currentTarget;
    try {
      const session = await adminApi('/login', {
        method: 'POST',
        body: Object.fromEntries(new FormData(form)),
      });
      form.reset();
      onLogin(session);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login-shell">
      <section className="login-card">
        <div className="login-head">
          <ShieldCheck size={36} />
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
        <p className="eyebrow">ONLYFACHOS · CONTROL PRIVADO</p>
        <h1>Administración</h1>
        <p>Acceso exclusivo del equipo autorizado. Las cuentas de la app no tienen acceso.</p>
        <form onSubmit={submit}>
          <label>
            Usuario administrador
            <input
              name="username"
              required
              maxLength={64}
              autoComplete="username"
              autoCapitalize="none"
            />
          </label>
          <label>
            Contraseña
            <input
              name="password"
              type="password"
              required
              maxLength={128}
              autoComplete="current-password"
            />
          </label>
          <ErrorNotice message={error} />
          <label>
            Código 2FA o de recuperación (si está activado)
            <input name="code" type="password" maxLength={64} autoComplete="one-time-code" />
          </label>
          <button className="primary" disabled={busy}>
            {busy ? 'Verificando…' : 'Entrar al panel'}
          </button>
        </form>
        <small>
          Cookie protegida · sesión máxima de 8 horas · caducidad tras 30 minutos sin solicitudes.
        </small>
      </section>
    </main>
  );
}
function Overview({ canSeePeople }) {
  const [days, setDays] = useState('30');
  const state = useLoad('/summary?days=' + days);
  const live = useLoad(canSeePeople ? '/live' : null, 15000);
  return (
    <>
      <div className="section-heading">
        <div>
          <h2>Estado de la comunidad</h2>
          <p>Usuarios reales, sin cuentas de demostración.</p>
        </div>
        <select aria-label="Periodo" value={days} onChange={(e) => setDays(e.target.value)}>
          {[7, 30, 90].map((n) => (
            <option key={n} value={n}>
              Últimos {n} días · UTC
            </option>
          ))}
        </select>
        <button
          onClick={() => {
            state.refresh();
            live.refresh();
          }}
        >
          <RefreshCw size={16} />
          Actualizar
        </button>
      </div>
      <LoadState state={state}>
        {(d) => (
          <>
            <div className="metrics">
              <Metric
                label="Usuarios registrados"
                value={d.users.total}
                note={`${d.users.registeredInPeriod} en el periodo`}
              />
              {canSeePeople && (
                <Metric
                  label="En primer plano ahora"
                  value={live.data?.total}
                  note={
                    live.data
                      ? 'Señal de los últimos 90 s · actualización cada 15 s'
                      : 'Conectando a presencia…'
                  }
                />
              )}
              <Metric label="Activos hoy · DAU" value={d.activity.daily} note="Únicos · día UTC" />
              <Metric label="Activos 7 días · WAU" value={d.activity.weekly} />
              <Metric label="Activos 30 días · MAU" value={d.activity.monthly} />
              <Metric
                label="Correos verificados"
                value={d.users.verified}
                note={`${d.users.pendingVerification} pendientes de verificación obligatoria`}
              />
              <Metric
                label="Conversaciones creadas"
                value={d.interactions.conversations}
                note={`${d.interactions.conversationsInPeriod} en el periodo`}
              />
              <Metric
                label="Con mensajes de ambos"
                value={d.interactions.mutual}
                note={`${d.interactions.started} con al menos un mensaje`}
              />
              <Metric
                label="Mensajes enviados"
                value={d.interactions.messages}
                note={`${d.interactions.messagesInPeriod} en el periodo; sin acceso al contenido`}
              />
              <Metric
                label="Citas coordinadas"
                value={d.interactions.confirmedDates}
                note="Propuestas aceptadas, no citas realizadas"
              />
              <Metric label="Reacciones a perfiles" value={d.interactions.swipes} />
              <Metric
                label="Visitas a perfiles"
                value={d.interactions.profileVisits}
                note="Una por visitante/perfil/día"
              />
            </div>
            <section className="panel">
              <h3>Actividad diaria</h3>
              <p>
                Medición en primer plano desde {date(d.measurementStartedAt)}. Clientes antiguos aún
                no envían esta señal.
              </p>
              <div
                className="chart"
                role="img"
                aria-label="Registros y usuarios activos por día; detalle en la tabla inferior"
              >
                {d.timeline.map((row) => (
                  <div
                    className="chart-day"
                    key={row.day}
                    title={`${row.day}: ${row.registrations} registros, ${row.active} activos`}
                  >
                    <i
                      className="bar registrations"
                      style={{
                        height: Math.max(
                          2,
                          (row.registrations /
                            Math.max(
                              1,
                              ...d.timeline.map((v) => Math.max(v.active, v.registrations)),
                            )) *
                            120,
                        ),
                      }}
                    />
                    <i
                      className="bar actives"
                      style={{
                        height: Math.max(
                          2,
                          (row.active /
                            Math.max(
                              1,
                              ...d.timeline.map((v) => Math.max(v.active, v.registrations)),
                            )) *
                            120,
                        ),
                      }}
                    />
                  </div>
                ))}
              </div>
              <p className="legend">
                ● Registros <span>● Activos en primer plano</span>
              </p>
              <details>
                <summary>Ver cifras diarias</summary>
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Día UTC</th>
                        <th>Registros</th>
                        <th>Activos</th>
                        <th>Mensajes</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.timeline
                        .slice()
                        .reverse()
                        .map((row) => (
                          <tr key={row.day}>
                            <td>{row.day}</td>
                            <td>{row.registrations}</td>
                            <td>{row.active}</td>
                            <td>{row.messages}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </section>
            <div className="columns">
              {Object.entries({
                cities: 'Ciudades declaradas',
                genders: 'Géneros',
                intentions: 'Intenciones',
              }).map(([key, title]) => (
                <section className="panel" key={key}>
                  <h3>{title}</h3>
                  <ul className="breakdown">
                    {d.demographics[key].map((item) => (
                      <li key={item.label}>
                        <span>{item.label}</span>
                        <strong>{item.count}</strong>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
            <section className="panel">
              <h3>Seguridad y calidad</h3>
              <div className="metrics compact">
                <Metric
                  label="Cuentas habilitadas"
                  value={d.users.enabled}
                  note="No significa que estén en línea"
                />
                <Metric
                  label="Suspendidas / bloqueadas"
                  value={d.users.suspended + d.users.blocked}
                />
                <Metric label="Denuncias por revisar" value={d.safety.pendingReports} />
                <Metric label="Referencias por revisar" value={d.safety.pendingReferences} />
                <Metric label="Comentarios de beta" value={d.safety.feedback} />
                <Metric label="Cuentas con Google" value={d.users.googleLinked} />
              </div>
              <p>
                Las denuncias y sanciones se gestionan en el{' '}
                <a href="/moderation" target="_blank" rel="noreferrer">
                  panel de moderación
                </a>
                , con su autorización independiente.
              </p>
            </section>
            <section className="notice">
              <h3>Cómo interpretar estas cifras</h3>
              {Object.values(d.definitions)
                .filter((v) => typeof v === 'string')
                .map((v) => (
                  <p key={v}>{v}</p>
                ))}
              <small>
                Último cálculo: {date(d.generatedAt)}. Los borrados no conservan un historial
                identificable.
              </small>
            </section>
          </>
        )}
      </LoadState>
      <ErrorNotice message={live.error} />
    </>
  );
}
function Live({ openUser }) {
  const state = useLoad('/live', 15000);
  return (
    <>
      <h2>Uso en tiempo real</h2>
      <p>
        Actualización cada 15 segundos. Una persona se cuenta una vez, aunque tenga varios
        dispositivos.
      </p>
      <LoadState state={state}>
        {(d) => (
          <>
            <div className="metrics">
              <Metric label="Personas en primer plano" value={d.total} />
              <Metric label="Sesiones en primer plano" value={d.sessions} />
            </div>
            <section className="panel">
              <p>
                Última actualización: {date(d.generatedAt)} · ventana de {d.windowSeconds} segundos.
              </p>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Usuario</th>
                      <th>Ciudad declarada</th>
                      <th>Plataforma</th>
                      <th>Pantalla</th>
                      <th>Última señal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {d.users.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <button className="link" onClick={() => openUser(u.id)}>
                            {u.name}
                          </button>
                        </td>
                        <td>{u.city || 'Sin indicar'}</td>
                        <td>{u.platform}</td>
                        <td>{labels[u.screen]}</td>
                        <td>{date(u.heartbeat_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!d.users.length && <p>Ninguna señal reciente de clientes actualizados.</p>}
              {d.truncated && <p>Se muestran los primeros 100 usuarios.</p>}
            </section>
          </>
        )}
      </LoadState>
    </>
  );
}
function UserList({ openUser }) {
  const [q, setQ] = useState(''),
    [search, setSearch] = useState('');
  const [ip, setIp] = useState(''),
    [ipInput, setIpInput] = useState('');
  const [status, setStatus] = useState('all'),
    [verified, setVerified] = useState('all'),
    [sort, setSort] = useState('newest');
  const [offset, setOffset] = useState(0);
  const state = useLoad('/users?' + new URLSearchParams({ q, status, verified, sort, offset, ip }));
  return (
    <>
      <h2>Usuarios registrados</h2>
      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          setOffset(0);
          setQ(search);
          setIp(ipInput.trim());
        }}
      >
        <label className="search">
          <Search size={17} />
          <input
            aria-label="Buscar usuarios"
            placeholder="Nombre, correo, ciudad o ID"
            maxLength={160}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <input
          className="ip-search"
          aria-label="IP de registro exacta"
          placeholder="IP de registro exacta (opcional)"
          maxLength={45}
          value={ipInput}
          onChange={(e) => setIpInput(e.target.value)}
        />
        <button>Buscar</button>
        <select
          aria-label="Estado de cuenta"
          value={status}
          onChange={(e) => {
            setOffset(0);
            setStatus(e.target.value);
          }}
        >
          <option value="all">Todos los estados</option>
          {['active', 'suspended', 'blocked'].map((v) => (
            <option key={v} value={v}>
              {labels[v]}
            </option>
          ))}
        </select>
        <select
          aria-label="Verificación de correo"
          value={verified}
          onChange={(e) => {
            setOffset(0);
            setVerified(e.target.value);
          }}
        >
          <option value="all">Todos los correos</option>
          <option value="yes">Verificados</option>
          <option value="no">Sin verificar</option>
        </select>
        <select
          aria-label="Orden"
          value={sort}
          onChange={(e) => {
            setOffset(0);
            setSort(e.target.value);
          }}
        >
          <option value="newest">Más recientes</option>
          <option value="oldest">Más antiguos</option>
          <option value="seen">Actividad API reciente</option>
        </select>
      </form>
      <LoadState state={state}>
        {(d) => (
          <section className="panel">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Usuario</th>
                    <th>Correo</th>
                    <th>Ciudad</th>
                    <th>Registro</th>
                    <th>Estado</th>
                    <th>Conversaciones</th>
                    <th>Mensajes enviados</th>
                  </tr>
                </thead>
                <tbody>
                  {d.users.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <button className="link" onClick={() => openUser(u.id)}>
                          {u.name}
                        </button>
                      </td>
                      <td>
                        {u.email}
                        <small>{u.verifiedAt ? 'Verificado' : 'Sin verificar'}</small>
                      </td>
                      <td>{u.city || 'Sin indicar'}</td>
                      <td>{date(u.created_at)}</td>
                      <td>
                        <span className={'badge ' + u.status}>{labels[u.status]}</span>
                      </td>
                      <td>{u.conversations}</td>
                      <td>{u.messages}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!d.users.length && <p>No hay usuarios para estos filtros.</p>}
            <Pager data={d} offset={offset} setOffset={setOffset} />
          </section>
        )}
      </LoadState>
    </>
  );
}
function Fields({ data }) {
  return (
    <dl className="fields">
      {Object.entries(data || {}).map(([key, value]) => (
        <div key={key}>
          <dt>{fieldLabels[key] || key}</dt>
          <dd>
            {key === 'photo' || key === 'photos' ? (
              <div className="photos">
                {(Array.isArray(value) ? value : [value]).filter(Boolean).map((photo, i) => (
                  <img key={i} src={photo} alt={`Foto de perfil ${i + 1}`} loading="lazy" />
                ))}
              </div>
            ) : typeof value === 'boolean' ? (
              value ? (
                'Sí'
              ) : (
                'No'
              )
            ) : (key === 'community' || key === 'preferences') && value ? (
              <Fields data={value} />
            ) : value && typeof value === 'object' ? (
              <pre>{JSON.stringify(value, null, 2)}</pre>
            ) : (
              String(value ?? '') || 'Sin indicar'
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
function UserDetail({ id, back, showConversations, deleted, allowDelete, mfaEnabled }) {
  const state = useLoad('/users/' + encodeURIComponent(id));
  const [deleting, setDeleting] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function remove(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    if (
      !window.confirm(
        '¿Eliminar esta cuenta y sus conversaciones de la base activa? Esta acción no se puede deshacer.',
      )
    )
      return;
    setBusy(true);
    setError('');
    try {
      await adminApi('/users/' + encodeURIComponent(id), { method: 'DELETE', body });
      form.reset();
      deleted();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <button onClick={back}>
        <ArrowLeft size={16} />
        Volver
      </button>
      <LoadState state={state}>
        {(d) => (
          <>
            <div className="section-heading">
              <div>
                <p className="eyebrow">FICHA PRIVADA</p>
                <h2>{d.profile.name}</h2>
                <p>
                  {d.profile.email} · {labels[d.status]} · ID: <code>{id}</code>
                </p>
              </div>
              <button onClick={() => showConversations(id)}>
                <MessageCircle size={16} />
                Ver interacciones
              </button>
            </div>
            <div className="metrics">
              {Object.entries({
                messagesSent: 'Mensajes enviados',
                messagesReceived: 'Mensajes recibidos',
                conversations: 'Conversaciones',
                swipesSent: 'Reacciones enviadas',
                swipesReceived: 'Reacciones recibidas',
                visitsReceived: 'Visitas recibidas',
                reportsReceived: 'Denuncias recibidas',
                blocksReceived: 'Bloqueos recibidos',
                referrals: 'Referidos',
              }).map(([key, label]) => (
                <Metric key={key} label={label} value={d.counts[key]} />
              ))}
            </div>
            <section className="panel">
              <h3>Conexión al registrarse</h3>
              {d.registration ? (
                <>
                  <dl className="fields">
                    <div>
                      <dt>Fecha de captura</dt>
                      <dd>{date(d.registration.capturedAt)}</dd>
                    </div>
                    <div>
                      <dt>IP observada por el servidor</dt>
                      <dd>
                        <code>{d.registration.ip || 'No disponible'}</code>
                      </dd>
                    </div>
                    <div>
                      <dt>País de red aproximado</dt>
                      <dd>
                        {d.registration.country || 'No disponible'} · {d.registration.countrySource}
                      </dd>
                    </div>
                    <div>
                      <dt>Navegador / dispositivo declarado</dt>
                      <dd>{d.registration.userAgent || 'No disponible'}</dd>
                    </div>
                    <div>
                      <dt>Método de registro</dt>
                      <dd>{d.registration.method}</dd>
                    </div>
                  </dl>
                  <details>
                    <summary>Datos originales del registro (sin credenciales)</summary>
                    <Fields data={d.registration.originalProfile} />
                  </details>
                </>
              ) : (
                <p>
                  No disponible: cuenta anterior a esta medición o datos de conexión con más de 90
                  días. No se reconstruye la IP a partir de datos actuales.
                </p>
              )}
              <p className="muted">
                {d.sameRegistrationIpCount !== null && (
                  <>
                    <strong>{d.sameRegistrationIpCount} cuenta(s)</strong> con esta IP de registro
                    en los últimos 90 días. Puedes buscarla en Usuarios.{' '}
                  </>
                )}
                Una IP puede pertenecer a una VPN, una red móvil o varias personas. El navegador es
                un dato declarado y puede falsificarse. No son prueba de identidad ni de fraude.
              </p>
            </section>
            <section className="panel">
              <h3>Perfil actual y datos compartidos</h3>
              <p>
                Puede haber cambiado desde el registro. No se muestran contraseñas, hashes,
                identificadores de Google ni tokens.
              </p>
              <Fields data={d.profile} />
            </section>
            <section className="panel">
              <h3>Actividad observada</h3>
              <p>Última solicitud autenticada: {date(d.lastApiAt)} (puede ser en segundo plano).</p>
              <details>
                <summary>Días con uso en primer plano ({d.activity.length})</summary>
                <ul>
                  {d.activity.map((day) => (
                    <li key={day.day}>
                      {day.day} · {date(day.first_at)} – {date(day.last_at)}
                    </li>
                  ))}
                </ul>
              </details>
            </section>
            {allowDelete && (
              <section className="panel danger-zone">
                <h3>Eliminar cuenta sospechosa</h3>
                <p>
                  Elimina el perfil, sesiones, fotos, mensajes y relaciones asociadas de la base
                  activa. Los respaldos siguen su política de conservación. No puede deshacerse
                  desde este panel.
                </p>
                {!d.canDelete ? (
                  <p>
                    Cuenta del equipo protegida: revoca su rol desde la consola del servidor antes
                    de eliminarla.
                  </p>
                ) : !deleting ? (
                  <button className="danger" onClick={() => setDeleting(true)}>
                    <Trash2 size={16} />
                    Preparar eliminación
                  </button>
                ) : (
                  <form onSubmit={remove}>
                    <label>
                      Motivo (sin copiar datos personales)
                      <textarea name="reason" minLength={5} maxLength={300} required />
                    </label>
                    <label>
                      Escribe el ID completo de la cuenta
                      <input name="confirmUserId" required pattern={id} autoComplete="off" />
                    </label>
                    <label>
                      Tu contraseña administrativa
                      <input
                        name="password"
                        type="password"
                        required
                        maxLength={128}
                        autoComplete="current-password"
                      />
                    </label>
                    <ErrorNotice message={error} />
                    {mfaEnabled && (
                      <label>
                        Código nuevo del autenticador o de recuperación
                        <input
                          name="code"
                          type="password"
                          required
                          maxLength={64}
                          autoComplete="one-time-code"
                        />
                      </label>
                    )}
                    <div className="toolbar">
                      <button className="danger" disabled={busy}>
                        Eliminar definitivamente
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setDeleting(false);
                          setError('');
                        }}
                      >
                        Cancelar
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}
          </>
        )}
      </LoadState>
    </>
  );
}
function ConversationList({ user, clearUser, openUser }) {
  const [stateFilter, setStateFilter] = useState('all'),
    [offset, setOffset] = useState(0);
  const state = useLoad(
    '/conversations?' + new URLSearchParams({ user: user || '', state: stateFilter, offset }),
  );
  return (
    <>
      <div className="section-heading">
        <div>
          <h2>Interacciones entre usuarios</h2>
          <p>
            Cada interacción muestra quién escribió a quién y cuántos mensajes envió cada
            participante. Solo metadatos: no hay acceso al contenido de mensajes, audios ni fotos.
          </p>
        </div>
        <select
          aria-label="Filtrar conversaciones"
          value={stateFilter}
          onChange={(e) => {
            setStateFilter(e.target.value);
            setOffset(0);
          }}
        >
          <option value="all">Todas</option>
          <option value="empty">Sin mensajes</option>
          <option value="started">Con mensajes</option>
          <option value="mutual">Ambos han escrito</option>
        </select>
      </div>
      {user && (
        <p>
          Filtrado por usuario: <code>{user}</code>{' '}
          <button
            onClick={() => {
              setOffset(0);
              clearUser();
            }}
          >
            Ver todos
          </button>
        </p>
      )}
      <LoadState state={state}>
        {(d) => (
          <section className="panel">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Quién escribe a quién</th>
                    <th>Total</th>
                    <th>Creada</th>
                    <th>Con apertura/lectura</th>
                    <th>Último mensaje</th>
                    <th>Invitaciones / citas aceptadas</th>
                  </tr>
                </thead>
                <tbody>
                  {d.conversations.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div className="exchange">
                          <div className="exchange-row">
                            <span>
                              <button className="link" onClick={() => openUser(c.user_a)}>
                                {c.name_a}
                              </button>{' '}
                              <span className="exchange-arrow">→</span>{' '}
                              <button className="link" onClick={() => openUser(c.user_b)}>
                                {c.name_b}
                              </button>
                            </span>
                            <strong>{c.messages_a}</strong>
                          </div>
                          <div className="exchange-row">
                            <span>
                              <button className="link" onClick={() => openUser(c.user_b)}>
                                {c.name_b}
                              </button>{' '}
                              <span className="exchange-arrow">→</span>{' '}
                              <button className="link" onClick={() => openUser(c.user_a)}>
                                {c.name_a}
                              </button>
                            </span>
                            <strong>{c.messages_b}</strong>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong>{c.message_count}</strong>
                        <small>{c.senders === 2 ? 'Ambos escriben' : 'Una sola persona'}</small>
                      </td>
                      <td>{date(c.created_at)}</td>
                      <td>{c.opened_by}/2 participantes</td>
                      <td>{date(c.last_message_at)}</td>
                      <td>
                        {c.invitations} / {c.confirmed_dates}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!d.conversations.length && <p>No hay conversaciones para este filtro.</p>}
            <Pager data={d} offset={offset} setOffset={setOffset} />
          </section>
        )}
      </LoadState>
    </>
  );
}
function Audit() {
  const [offset, setOffset] = useState(0);
  const state = useLoad('/audit?offset=' + offset);
  return (
    <>
      <h2>Auditoría administrativa</h2>
      <p>
        Accesos, consultas de datos y eliminaciones. Conservación máxima: 180 días. La identidad de
        cuentas eliminadas se desvincula.
      </p>
      <LoadState state={state}>
        {(d) => (
          <section className="panel">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Administrador</th>
                    <th>Acción</th>
                    <th>Usuario afectado</th>
                    <th>Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {d.audit.map((a) => (
                    <tr key={a.id}>
                      <td>{date(a.created_at)}</td>
                      <td>{a.username || 'Operador eliminado'}</td>
                      <td>{labels[a.action] || a.action}</td>
                      <td>{a.target_user_id || '—'}</td>
                      <td>{a.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager data={d} offset={offset} setOffset={setOffset} />
          </section>
        )}
      </LoadState>
    </>
  );
}
function ReportEvidence({ id, mfaEnabled }) {
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const controller = React.useRef(null);
  useEffect(() => () => controller.current?.abort(), []);
  async function reveal(event) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    event.currentTarget.reset();
    setBusy(true);
    setError('');
    controller.current = new AbortController();
    try {
      const data = await adminApi('/reports/' + encodeURIComponent(id) + '/evidence', {
        method: 'POST',
        body,
        signal: AbortSignal.any([controller.current.signal, AbortSignal.timeout(20_000)]),
      });
      if (!controller.current.signal.aborted) setResult(data);
    } catch (e) {
      if (!controller.current.signal.aborted) setError(e.message);
    } finally {
      if (!controller.current.signal.aborted) setBusy(false);
    }
  }
  return (
    <section className="report-evidence">
      <p className="muted">
        Solo se conserva una muestra de esta conversación enviada con la denuncia. Consultarla deja
        un registro de auditoría. Los archivos no se conservan; sus metadatos no permiten verlos ni
        demostrar qué contenían.
      </p>
      <ErrorNotice message={error} />
      {!result ? (
        <form onSubmit={reveal}>
          {mfaEnabled && (
            <>
              <label>
                Tu contraseña administrativa
                <input
                  name="password"
                  type="password"
                  required
                  maxLength={128}
                  autoComplete="current-password"
                />
              </label>
              <label>
                Código nuevo del autenticador o de recuperación
                <input
                  name="code"
                  type="password"
                  required
                  maxLength={64}
                  autoComplete="one-time-code"
                />
              </label>
            </>
          )}
          <button disabled={busy}>
            {busy ? 'Consultando…' : 'Consultar evidencia (acceso auditado)'}
          </button>
        </form>
      ) : (
        <>
          <button onClick={() => setResult(null)}>Ocultar evidencia</button>
          {!result.evidence ? (
            <p>No hay evidencia disponible: no se adjuntó o ya caducó.</p>
          ) : (
            <>
              <p>
                {result.evidence.messages.length} de {result.evidence.totalMessages} mensajes al
                denunciar · caduca: {date(result.evidence.expiresAt)}
              </p>
              <ol className="evidence-messages">
                {result.evidence.messages.map((message) => (
                  <li key={message.id}>
                    <strong>
                      {message.side === 'reporter' ? 'Denunciante' : 'Perfil denunciado'}
                    </strong>
                    <small>
                      {' '}
                      · {date(message.createdAt)} · {message.kind}
                    </small>
                    {message.text !== undefined ? (
                      <p>{message.text}</p>
                    ) : (
                      <p>
                        Archivo no conservado · {number(message.encodedLength)} caracteres
                        codificados
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            </>
          )}
        </>
      )}
    </section>
  );
}
function Reports({ mfaEnabled }) {
  const [status, setStatus] = useState('pending');
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState(null);
  const state = useLoad('/reports?' + new URLSearchParams({ status, offset }));
  return (
    <>
      <div className="section-heading">
        <div>
          <h2>Denuncias y evidencia</h2>
          <p>Revisión privada de casos concretos. No permite explorar historiales de chat.</p>
        </div>
        <select
          aria-label="Estado de la denuncia"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setOffset(0);
            setSelected(null);
          }}
        >
          {['pending', 'reviewing', 'resolved', 'dismissed', 'all'].map((value) => (
            <option key={value} value={value}>
              {labels[value] || 'Todas'}
            </option>
          ))}
        </select>
      </div>
      <LoadState state={state}>
        {(data) => (
          <>
            {data.reports.length === 0 && (
              <p className="panel">No hay denuncias con este estado.</p>
            )}
            {data.reports.map((report) => (
              <section className="panel" key={report.id}>
                <h3>
                  {report.reason} · {labels[report.status]}
                </h3>
                <p>
                  {report.reporter_name} → {report.target_name} · {date(report.created_at)}
                </p>
                <p className="report-details">{report.details || 'Sin detalles adicionales.'}</p>
                <p className="muted">
                  <small>ID: {report.id}</small>
                </p>
                {report.has_evidence ? (
                  selected === report.id ? (
                    <>
                      <button onClick={() => setSelected(null)}>Cerrar revisión</button>
                      <ReportEvidence key={report.id} id={report.id} mfaEnabled={mfaEnabled} />
                    </>
                  ) : (
                    <p>
                      <button onClick={() => setSelected(report.id)}>
                        Revisar evidencia disponible
                      </button>
                    </p>
                  )
                ) : (
                  <p className="muted">Sin evidencia de conversación disponible.</p>
                )}
              </section>
            ))}
            <Pager
              data={data}
              offset={offset}
              setOffset={(value) => {
                setSelected(null);
                setOffset(value);
              }}
            />
          </>
        )}
      </LoadState>
    </>
  );
}
function Security({ onLogout, mfaEnabled, onSessionChange }) {
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function change(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    const form = event.currentTarget;
    const input = Object.fromEntries(new FormData(form));
    if (input.newPassword !== input.confirmPassword) {
      setError('Las contraseñas nuevas no coinciden.');
      setBusy(false);
      return;
    }
    try {
      await adminApi('/password', {
        method: 'POST',
        body: {
          currentPassword: input.currentPassword,
          newPassword: input.newPassword,
          code: input.code || '',
        },
      });
      form.reset();
      onLogout();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <MfaSecurity onSessionChange={onSessionChange} />
      <section className="panel narrow">
        <h2>Seguridad del administrador</h2>
        <p>
          La cuenta administrativa es independiente de la app. Cambiar la contraseña cierra todas
          sus sesiones.
        </p>
        <form onSubmit={change}>
          <label>
            Contraseña actual
            <input
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              maxLength={128}
              required
            />
          </label>
          <label>
            Nueva contraseña (16 caracteres como mínimo)
            <input
              name="newPassword"
              type="password"
              autoComplete="new-password"
              minLength={16}
              maxLength={128}
              required
            />
          </label>
          <label>
            Repite la nueva contraseña
            <input
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              minLength={16}
              maxLength={128}
              required
            />
          </label>
          <ErrorNotice message={error} />
          {mfaEnabled && (
            <label>
              Código nuevo del autenticador o de recuperación
              <input
                name="code"
                type="password"
                required
                maxLength={64}
                autoComplete="one-time-code"
              />
            </label>
          )}
          <button className="primary" disabled={busy}>
            Cambiar y cerrar sesiones
          </button>
        </form>
        <p>
          Para recuperar o desactivar el acceso, el operador del servidor dispone de{' '}
          <code>npm run admin -- reset admin</code> y <code>disable admin</code>.
        </p>
      </section>
    </>
  );
}
function Dashboard() {
  const [session, setSession] = useState(null),
    [booting, setBooting] = useState(true),
    [error, setError] = useState('');
  const [tab, setTab] = useState('overview'),
    [user, setUser] = useState(null),
    [conversationUser, setConversationUser] = useState('');
  const [notice, setNotice] = useState('');
  const [theme, setTheme] = useState(() => applyAdminTheme());
  const toggleTheme = () => setTheme(setAdminTheme(theme === 'dark' ? 'light' : 'dark'));
  useEffect(() => watchSystemTheme(setTheme), []);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab, user]);
  const accept = useCallback((value) => {
    setAdminCsrf(value.csrf);
    setSession(value);
    setError('');
  }, []);
  const clear = useCallback(() => {
    setAdminCsrf('');
    setSession(null);
    setUser(null);
    setConversationUser('');
    setTab('overview');
  }, []);
  useEffect(() => {
    let alive = true;
    adminApi('/me')
      .then((data) => {
        if (alive) accept(data);
      })
      .catch((e) => {
        if (alive && e.status !== 401) setError(e.message);
      })
      .finally(() => {
        if (alive) setBooting(false);
      });
    window.addEventListener('admin-session-expired', clear);
    return () => {
      alive = false;
      window.removeEventListener('admin-session-expired', clear);
    };
  }, [accept, clear]);
  async function logout() {
    try {
      await adminApi('/logout', { method: 'POST', body: {} });
      clear();
    } catch (e) {
      setError(e.message);
    }
  }
  const openUser = (id) => {
    setUser(id);
    setTab('users');
    setNotice('');
  };
  if (booting)
    return (
      <main className="login-shell" role="status">
        Preparando acceso seguro…
      </main>
    );
  if (!session)
    return (
      <>
        <ErrorNotice message={error} />
        <Login onLogin={accept} theme={theme} onToggleTheme={toggleTheme} />
      </>
    );
  return (
    <div className="admin-layout">
      <aside className="sidebar">
        <a className="brand" href="/admin">
          <ShieldCheck />
          ONLYFACHOS<small>Administración web</small>
        </a>
        <nav aria-label="Secciones del panel">
          {tabs
            .filter(
              ([key]) =>
                key === 'security' ||
                (session.permissions || []).includes(key === 'overview' ? 'summary' : key),
            )
            .map(([key, title, Icon]) => (
              <button
                key={key}
                aria-current={tab === key ? 'page' : undefined}
                onClick={() => {
                  setTab(key);
                  setUser(null);
                  setNotice('');
                }}
              >
                <Icon size={18} />
                {title}
              </button>
            ))}
        </nav>
        <div className="sidebar-bottom">
          <span>
            {session.username} · {labels[session.role] || session.role}
          </span>
          <button onClick={logout}>
            <LogOut size={17} />
            Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="content">
        <header className="topbar">
          <span>
            <Activity size={16} />
            Consola privada de operaciones
          </span>
          <div className="topbar-meta">
            <small>Acceso auditado · datos confidenciales</small>
            <ThemeToggle theme={theme} onToggle={toggleTheme} />
          </div>
        </header>
        <ErrorNotice message={error} />
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {tab === 'overview' && <Overview canSeePeople={session.permissions?.includes('live')} />}
        {tab === 'live' && <Live openUser={openUser} />}
        {tab === 'users' &&
          (user ? (
            <UserDetail
              key={user}
              id={user}
              allowDelete={session.permissions?.includes('deleteUsers')}
              mfaEnabled={session.mfaEnabled}
              back={() => setUser(null)}
              showConversations={(id) => {
                setConversationUser(id);
                setUser(null);
                setTab('conversations');
              }}
              deleted={() => {
                setUser(null);
                setNotice(
                  'Cuenta eliminada de la base activa. Sesiones revocadas y operación auditada.',
                );
              }}
            />
          ) : (
            <UserList openUser={openUser} />
          ))}
        {tab === 'conversations' && (
          <ConversationList
            key={conversationUser}
            user={conversationUser}
            clearUser={() => setConversationUser('')}
            openUser={openUser}
          />
        )}
        {tab === 'audit' && <Audit />}
        {tab === 'reports' && <Reports mfaEnabled={session.mfaEnabled} />}
        {tab === 'photos' && <PhotoReviews mfaEnabled={session.mfaEnabled} />}
        {tab === 'security' && (
          <Security onLogout={clear} mfaEnabled={session.mfaEnabled} onSessionChange={accept} />
        )}
      </main>
    </div>
  );
}
class Boundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main className="login-shell">
        <section className="panel">
          <h1>No se pudo mostrar el panel</h1>
          <button onClick={() => location.reload()}>Recargar</button>
        </section>
      </main>
    ) : (
      this.props.children
    );
  }
}
applyAdminTheme();
createRoot(document.getElementById('root')).render(
  <Boundary>
    <Dashboard />
  </Boundary>,
);
