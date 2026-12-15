import { t, getLanguage, translateCommon } from './locale.mjs';
import React, { useEffect, useState } from 'react';
import LanguagePicker from './LanguagePicker';
import {
  ArrowLeft,
  ArrowRight,
  Settings,
  ChevronRight,
  Eye,
  Pencil,
  Shield,
  Sparkles,
  Check,
  MessageCircle,
  Camera,
  Bell,
  MapPin,
} from 'lucide-react';
import { api } from './api';
import { adsAvailable, linkGoogle } from './mobile';
import { pushStatus, enablePush, disablePush, openPushSettings, testPush } from './push';
import { updatesAvailable } from './app-updates.mjs';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Button, Modal, Photo, locationLabel } from './Shared';
import { communityCardContent } from './community-card.mjs';
import { profileCompletion } from './profile-completion.mjs';
import PhotoReviewNotice from './PhotoReviewNotice.jsx';
import ProfileExtras from './ProfileExtras';
import { ProfileReferences, ManageReferences, ReferencesList } from './References';
import { promptByCode } from '../server/profile-prompts.mjs';

export function Toggle({ label, hint, checked, onChange, disabled = false }) {
  return (
    <label className="beta-row toggle-row">
      <span>
        <b>{t(label)}</b>
        {hint && <small>{t(hint)}</small>}
      </span>
      <input
        type="checkbox"
        role="switch"
        checked={!!checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
    </label>
  );
}
function Row({ title, value, hint, onClick, disabled = false }) {
  return (
    <button type="button" className="beta-row" onClick={onClick} disabled={disabled}>
      <span>
        <b>{t(title)}</b>
        {hint && <small>{t(hint)}</small>}
      </span>
      <span>
        {t(value)}
        <ChevronRight size={18} />
      </span>
    </button>
  );
}
export function ProfileDetail({ profile: p, me, onWrite, safety, onClose }) {
  const [referencesOpen, setReferencesOpen] = useState(false);
  if (referencesOpen)
    return <ReferencesList profile={p} onClose={() => setReferencesOpen(false)} />;
  const c = p.community || {},
    photos = c.photos?.length ? c.photos : [p.photo],
    common = p.common || [];
  return (
    <Modal
      title={t('PERFIL DE ') + p.name.toUpperCase()}
      className="profile-detail-modal"
      onClose={onClose}
    >
      <div className="detail-hero">
        <Photo profile={{ ...p, photo: photos[0] }} />
        <div>
          <small>{p.demo ? t('PERFIL FICTICIO · DEMO') : p.online ? t('● EN LÍNEA') : ''}</small>
          <h1>
            {p.name}, {p.age}
          </h1>
          <p>
            <mark>{t(c.current) || t('Ideas propias')}</mark> {p.occupation} · {locationLabel(p)}
          </p>
        </div>
      </div>
      <div className="detail-copy">
        <p>{p.bio || t('Una buena conversación empieza con un hola.')}</p>
        <section className="common-panel">
          <h3>
            {common.length ? common.length + t(' COSAS EN COMÚN') : t('ALGO POR DESCUBRIR')}{' '}
            <small>{t('CONTIGO')}</small>
          </h3>
          {common.length ? (
            <div>
              {common.map((v) => (
                <b key={v}>{translateCommon(v)}</b>
              ))}
            </div>
          ) : (
            <p>{t('Pregúntale qué le mueve. No hace falta pensar igual en todo.')}</p>
          )}
        </section>
        <h4>{t('SU LADO DEL ESPECTRO')}</h4>
        <dl className="detail-facts">
          {[
            ['De derecha', t(c.years)],
            ['Corriente', t(c.current)],
            ['Fe', c.faith === 'Sí' ? t(c.denomination) || t('Creyente') : t(c.faith)],
            ['Hijos', t(c.children)],
            ['Partido', [t(c.partyStance), c.party].filter(Boolean).join(' · ')],
            ['Trabajo', p.occupation],
            ['Idiomas', c.languages?.map((l) => t(l.language) + ' · ' + t(l.level)).join(', ')],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{t(k)}</dt>
              <dd>{v || t('Sin compartir')}</dd>
            </div>
          ))}
        </dl>
        {photos[1] && (
          <img className="detail-photo" src={photos[1]} alt={t('Segunda foto de ') + p.name} />
        )}
        <h2>{t('LO QUE CONSUME')}</h2>
        {[
          ['STREAMERS', c.streamers, 'Ve '],
          ['ESCRITORES Y PENSADORES', c.authors, 'Lee a '],
          ['ARTISTAS Y CANTANTES', c.artists, 'Escucha '],
          ['CREADORES', c.creators, 'Sigue a '],
        ].map(([k, v, prefix]) => (
          <section className="detail-tags" key={k}>
            <h4>{t(k)}</h4>
            <div>
              {v?.length ? (
                v.map((s) => (
                  <span key={s} className={common.includes(prefix + s) ? 'shared' : ''}>
                    {s}
                  </span>
                ))
              ) : (
                <small>{t('Sin compartir')}</small>
              )}
            </div>
          </section>
        ))}
        {c.debate && (
          <blockquote className="debate">
            <mark>{t('HABLEMOS DE')}</mark>
            <h2>{c.debate}</h2>
          </blockquote>
        )}
        {c.prompts
          ?.filter((item) => item.answer?.trim() && promptByCode(item.code))
          .map((item) => (
            <blockquote className="debate profile-public-prompt" key={item.code}>
              <mark>{t(promptByCode(item.code).text)}</mark>
              <p>{item.answer}</p>
            </blockquote>
          ))}
        {photos.slice(2).map((src, i) => (
          <img
            key={i}
            className="detail-photo"
            src={src}
            alt={t('Foto ') + (i + 3) + t(' de ') + p.name}
          />
        ))}
        <ProfileReferences profile={p} onOpen={() => setReferencesOpen(true)} />
      </div>
      <footer className="detail-footer">
        <button
          className="icon-button"
          aria-label={t('Bloquear o denunciar perfil')}
          onClick={() => safety(p)}
        >
          <Shield size={20} />
        </button>
        <Button onClick={() => onWrite(p)}>
          <MessageCircle size={17} />
          {p.id === me.id ? t('ASÍ TE VEN') : t('ESCRIBIRLE A ') + p.name.toUpperCase()}
        </Button>
      </footer>
    </Modal>
  );
}
export function BetaAccount({
  user,
  onEdit,
  onPreview,
  onSettings,
  onAffiliate,
  onProfileSaved,
  saveSettings,
  onPro,
  notify,
}) {
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState(false);
  const [statsReload, setStatsReload] = useState(0);
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [referencesOpen, setReferencesOpen] = useState(false);
  const [pauseBusy, setPauseBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    setStats(null);
    setStatsError(false);
    api('/me/stats')
      .then((data) => {
        if (alive) setStats(data);
      })
      .catch(() => {
        if (alive) setStatsError(true);
      });
    return () => {
      alive = false;
    };
  }, [user.id, statsReload]);
  const c = user.community || {},
    photos = c.photos?.length ? c.photos : user.photo ? [user.photo] : [];
  const { percent, next } = profileCompletion(user);
  const current = communityCardContent(user).facts[2][1];
  return (
    <section className="beta-page account-beta">
      <div className="beta-heading">
        <h1>{t('MI PERFIL')}</h1>
        <button className="icon-button" aria-label={t('Abrir ajustes')} onClick={onSettings}>
          <Settings />
        </button>
      </div>
      <div className="beta-identity">
        <button
          className="account-avatar-button"
          aria-label={t('Ver mi perfil público')}
          onClick={onPreview}
        >
          <Photo profile={user} className="account-avatar" />
        </button>
        <div className="account-identity-copy">
          <h2>
            {user.name}, {user.age}
          </h2>
          <p>
            <span className="current-tag">{t(current) || t('Ideas propias')}</span>
          </p>
          {user.occupation && <p>{user.occupation}</p>}
          <p>{locationLabel(user)}</p>
          {user.demo && <small>{t('PERFIL DE DEMOSTRACIÓN')}</small>}
        </div>
      </div>
      <div className="beta-actions">
        <Button onClick={() => onEdit(1)}>
          <Pencil size={16} />
          {t('Editar perfil')}
        </Button>
        <Button className="secondary" onClick={onPreview}>
          <Eye size={16} />
          {t('Cómo me ven')}
        </Button>
      </div>
      <PhotoReviewNotice user={user} onEdit={() => onEdit(1)} />
      <section className={'beta-panel completeness' + (next ? ' needs-completion' : '')}>
        <b>
          {t('Tu perfil está al ')}
          {percent}%
        </b>
        <strong>{percent}%</strong>
        <progress aria-label={t('Perfil completado')} value={percent} max="100" />
        <small>
          {t(
            next
              ? 'Completa tu perfil a tu ritmo. Política y religión son opcionales.'
              : 'Tu perfil está completo. Puedes actualizarlo cuando quieras.',
          )}
        </small>
        {next && (
          <p className="completion-match-message">
            {t(
              'Completar los pasos pendientes ayuda a que te conozcan mejor y puede aumentar tus posibilidades de hacer match.',
            )}
          </p>
        )}
        {next && (
          <button
            className="text-link completion-next"
            onClick={() => (next.section === 'extras' ? setExtrasOpen(true) : onEdit(next.section))}
          >
            {t(next.label)}
            <ArrowRight size={14} />
          </button>
        )}
      </section>
      <div
        className="beta-stats account-stats"
        aria-label={t('Estadísticas de mi perfil')}
        aria-busy={!stats && !statsError}
      >
        {[
          ['VISITAS', stats?.visits],
          ['CHATS', stats?.chats],
          ['CITAS', stats?.dates],
        ].map(([k, v]) => (
          <div key={k}>
            <b>{v ?? '—'}</b>
            <small>{t(k)}</small>
          </div>
        ))}
      </div>
      {statsError && (
        <p className="hint account-stats-error" role="status">
          {t('No pudimos cargar tus estadísticas.')}{' '}
          <button className="text-link" onClick={() => setStatsReload((n) => n + 1)}>
            {t('Reintentar')}
          </button>
        </p>
      )}
      <button className="pro-banner" onClick={onPro}>
        <Sparkles />
        <span>
          <b>{t('CONOCE ONLYFACHOS PRO')}</b>
          <small>{t('Estamos preparando lo que viene. Sin cobros en la beta.')}</small>
        </span>
        <ChevronRight />
      </button>
      <div className="beta-heading mini">
        <h4>
          {t('MIS FOTOS · ')}
          {photos.length}/6
        </h4>
        <button className="text-link" onClick={() => onEdit(1)}>
          {t('Editar fotos')}
        </button>
      </div>
      <div className="beta-photos">
        {photos.map((src, i) => (
          <button key={i} onClick={() => onEdit(1)} aria-label={t('Editar foto ') + (i + 1)}>
            <img src={src} alt={t('Mi foto ') + (i + 1)} />
            {i === 0 && <small>{t('PRINCIPAL')}</small>}
          </button>
        ))}
      </div>
      <div className="beta-group">
        <Row
          title={t('Mis referencias')}
          hint={t('Recibidas y escritas')}
          onClick={() => setReferencesOpen(true)}
        />
        {onAffiliate && (
          <Row
            title={t('Programa de afiliados')}
            hint={t('Comparte tu enlace y consulta tus referidos.')}
            onClick={onAffiliate}
          />
        )}
        <Row
          title={t('Lo básico')}
          hint={t('Nombre, bio, ciudad, sexo, trabajo')}
          onClick={() => onEdit(1)}
        />
        <Row
          title={t('Qué consumes')}
          hint={t('Streamings, pensadores, artistas')}
          onClick={() => onEdit(2)}
        />
        <Row
          title={t('Tu lado del espectro')}
          hint={t('Corriente, fe, hijos, Hablemos de')}
          onClick={() => onEdit(3)}
        />
        <Row
          title={t('Más sobre ti')}
          hint={t('Preguntas, idiomas y viajes')}
          onClick={() => setExtrasOpen(true)}
        />
        <Toggle
          label={t('Pausar perfil')}
          hint={t(
            user.settings?.paused
              ? 'Tu perfil está pausado; tus chats siguen disponibles.'
              : 'Nadie nuevo te ve; tus chats siguen',
          )}
          checked={user.settings?.paused}
          disabled={pauseBusy}
          onChange={async (paused) => {
            setPauseBusy(true);
            try {
              await saveSettings({ paused });
            } finally {
              setPauseBusy(false);
            }
          }}
        />
      </div>
      <p className="hint beta-version">{t('ONLYFACHOS · BETA 1 · MAYORES DE 18 AÑOS')}</p>
      {extrasOpen && (
        <ProfileExtras
          user={user}
          onClose={() => setExtrasOpen(false)}
          onSaved={(next) => {
            onProfileSaved(next);
            setExtrasOpen(false);
            notify('Perfil guardado. Ya tiene tu toque.');
          }}
        />
      )}
      {referencesOpen && <ManageReferences user={user} onClose={() => setReferencesOpen(false)} />}
    </section>
  );
}
export function BetaSettings({
  googleEnabled,
  user,
  theme,
  setTheme,
  saveSettings,
  onBack,
  onLegal,
  onDelete,
  logout,
  exportData,
  notify,
  onService,
  onAdPrivacy,
}) {
  const [blocked, setBlocked] = useState(null),
    [showBlocked, setShowBlocked] = useState(false),
    [working, setWorking] = useState(false);
  const [googleLinkOpen, setGoogleLinkOpen] = useState(false),
    [linkError, setLinkError] = useState('');
  const [passwordOpen, setPasswordOpen] = useState(false),
    [passwordError, setPasswordError] = useState('');
  const s = user.settings || {};
  const [push, setPush] = useState({ available: false, enabled: false });
  const [pushBusy, setPushBusy] = useState(false),
    [pushError, setPushError] = useState('');
  const [testBusy, setTestBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    const refresh = () => {
      if (!user.demo)
        return pushStatus(user.id)
          .then((value) => {
            if (alive) setPush(value);
          })
          .catch((error) => {
            if (alive) setPushError(error.message);
          });
    };
    refresh();
    const received = () => refresh();
    const visible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('onlyfachos:push-received', received);
    document.addEventListener('visibilitychange', visible);
    let handle;
    if (Capacitor.isNativePlatform())
      App.addListener('appStateChange', ({ isActive }) => {
        if (isActive) refresh();
      })
        .then((h) => {
          if (alive) handle = h;
          else h.remove();
        })
        .catch(() => {});
    return () => {
      alive = false;
      handle?.remove();
      window.removeEventListener('onlyfachos:push-received', received);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [user.id]);
  async function unblock(id) {
    setWorking(true);
    try {
      await api('/me/blocked/' + id, { method: 'DELETE' });
      setBlocked((v) => v.filter((p) => p.id !== id));
      notify('Perfil desbloqueado. Los mensajes borrados por el bloqueo no se recuperan.');
    } catch (e) {
      notify(e.message, true);
    } finally {
      setWorking(false);
    }
  }
  return (
    <section className="beta-page settings-beta">
      <div className="beta-heading">
        <button className="icon-button" aria-label={t('Volver a mi perfil')} onClick={onBack}>
          <ArrowLeft />
        </button>
        <h1>{t('AJUSTES')}</h1>
      </div>
      <h4>{t('APARIENCIA')}</h4>
      <div className="segmented">
        {[
          ['light', 'Claro'],
          ['dark', 'Oscuro'],
          ['auto', 'Automático'],
        ].map(([v, label]) => (
          <button
            key={v}
            aria-pressed={theme === v}
            className={theme === v ? 'selected' : ''}
            onClick={() => {
              setTheme(v);
              saveSettings({ appearance: v });
            }}
          >
            {t(label)}
          </button>
        ))}
      </div>
      <h4>{t('IDIOMA DE LA APP')}</h4>
      <LanguagePicker onChange={(language) => saveSettings({ language })} />
      <h4>{t('CUENTA')}</h4>
      {googleLinkOpen && (
        <Modal title={t('Vincular Google')} onClose={() => setGoogleLinkOpen(false)}>
          <p>
            {t(
              'Confirma tu contraseña y elige la cuenta de Google con el mismo correo. Se conservarán tu perfil, fotos y conversaciones.',
            )}
          </p>
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              setWorking(true);
              setLinkError('');
              const password = new FormData(e.currentTarget).get('password');
              try {
                await linkGoogle(password);
                setGoogleLinkOpen(false);
              } catch (error) {
                setLinkError(error.message);
              } finally {
                setWorking(false);
              }
            }}
          >
            <label>
              {t('Contraseña actual')}
              <input
                type="password"
                name="password"
                required
                maxLength={128}
                autoComplete="current-password"
              />
            </label>
            {linkError && (
              <p className="form-error" role="alert">
                {t(linkError)}
              </p>
            )}
            <Button disabled={working}>{t('Vincular Google')}</Button>
          </form>
        </Modal>
      )}
      {passwordOpen && (
        <Modal title={t('Cambiar contraseña')} onClose={() => setPasswordOpen(false)}>
          <p>{t('Al cambiarla, se cerrarán los accesos anteriores a este dispositivo.')}</p>
          <form
            className="form"
            onSubmit={async (e) => {
              e.preventDefault();
              const values = new FormData(e.currentTarget);
              const currentPassword = values.get('currentPassword');
              const newPassword = values.get('newPassword');
              const confirmation = values.get('confirmation');
              setPasswordError('');
              if (newPassword !== confirmation) {
                setPasswordError('Las contraseñas no coinciden.');
                return;
              }
              setWorking(true);
              try {
                await api('/me/password', {
                  method: 'POST',
                  body: { currentPassword, newPassword },
                });
                setPasswordOpen(false);
                notify('Contraseña actualizada.');
              } catch (error) {
                setPasswordError(error.message);
              } finally {
                setWorking(false);
              }
            }}
          >
            <label>
              {t('Contraseña actual')}
              <input
                type="password"
                name="currentPassword"
                required
                maxLength={128}
                autoComplete="current-password"
              />
            </label>
            <label>
              {t('Nueva contraseña')}
              <input
                type="password"
                name="newPassword"
                required
                minLength={10}
                maxLength={128}
                autoComplete="new-password"
              />
            </label>
            <label>
              {t('Repite la nueva contraseña')}
              <input
                type="password"
                name="confirmation"
                required
                minLength={10}
                maxLength={128}
                autoComplete="new-password"
              />
            </label>
            {passwordError && (
              <p className="form-error" role="alert">
                {t(passwordError)}
              </p>
            )}
            <Button disabled={working}>{t('Guardar contraseña')}</Button>
          </form>
        </Modal>
      )}
      <div className="beta-group">
        <div className="beta-row">
          <b>{t('Correo')}</b>
          <span className="break-word">{user.email || t('Sesión demo')}</span>
        </div>
        {!user.demo && googleEnabled && (
          <Row
            title={t('Google')}
            value={user.googleLinked ? t('Vinculado') : t('Vincular')}
            onClick={() => {
              if (!user.googleLinked) setGoogleLinkOpen(true);
            }}
          />
        )}
        {!user.demo && user.passwordSet && (
          <Row
            title={t('Cambiar contraseña')}
            hint={t('Revoca los accesos anteriores al guardar una nueva.')}
            onClick={() => {
              setPasswordError('');
              setPasswordOpen(true);
            }}
          />
        )}
        <Row
          title={t('Verificación')}
          value={user.emailVerified ? t('Verificado') : t('Sin verificar')}
          onClick={user.emailVerified ? undefined : () => onService('verification')}
        />
        <Row title={t('Suscripción')} value="Gratis" onClick={() => onService('pro')} />
      </div>
      <h4>{t('NOTIFICACIONES')}</h4>
      <div className="beta-group">
        {!user.demo && (
          <Row
            title={t('Notificaciones en este dispositivo')}
            value={
              pushBusy
                ? t('Comprobando…')
                : push.enabled
                  ? t('Activadas')
                  : push.available
                    ? t('Desactivadas')
                    : t('No disponible')
            }
            disabled={pushBusy}
            onClick={async () => {
              if (pushBusy) return;
              setPushBusy(true);
              setPushError('');
              try {
                if (!push.available && !push.enabled) {
                  const state = await pushStatus(user.id);
                  setPush(state);
                  if (!state.available)
                    throw Error(
                      t('Las notificaciones aún no están disponibles en este dispositivo.'),
                    );
                  return;
                }
                if (push.enabled) await disablePush();
                else {
                  await enablePush(user.id);
                  if (Capacitor.getPlatform() === 'android') await testPush();
                }
                const current = await pushStatus(user.id);
                setPush(current);
                if (!push.enabled && !current.enabled)
                  throw Error(t('No pudimos confirmar la activación. Inténtalo de nuevo.'));
                notify(push.enabled ? 'Notificaciones desactivadas.' : 'Notificaciones activadas.');
              } catch (error) {
                setPushError(error.message);
                notify(error.message, true);
              } finally {
                setPushBusy(false);
              }
            }}
          />
        )}
        {[
          ['messages', 'Mensajes nuevos'],
          ['dates', 'Avisos de cita'],
        ].map(([key, label]) => (
          <Toggle
            key={key}
            label={t(label)}
            checked={s[key]}
            onChange={(value) => saveSettings({ [key]: value })}
          />
        ))}
      </div>
      {!user.demo && push.enabled && (
        <button
          className="button secondary"
          disabled={pushBusy || testBusy}
          onClick={async () => {
            setTestBusy(true);
            setPushError('');
            try {
              await testPush();
              setPush(await pushStatus(user.id));
              notify('Prueba enviada. Debe aparecer una notificación en este teléfono.');
            } catch (e) {
              setPushError(e.message);
            } finally {
              setTestBusy(false);
              pushStatus(user.id)
                .then(setPush)
                .catch(() => {});
            }
          }}
        >
          {t(testBusy ? 'Enviando prueba…' : 'Probar notificaciones')}
        </button>
      )}
      {push.delivery?.testAt && (
        <p className="hint" role="status">
          {t(
            push.delivery.receivedAt >= push.delivery.testAt
              ? 'Notificación recibida en este dispositivo.'
              : push.delivery.errorCode
                ? 'El servidor no pudo entregar el último aviso. Vuelve a probar.'
                : 'Prueba enviada. Debe aparecer una notificación en este teléfono.',
          )}
        </p>
      )}
      {pushBusy && (
        <p className="hint" role="status">
          {t('Completa el permiso del sistema. Estamos registrando este dispositivo…')}
        </p>
      )}
      {pushError && (
        <p className="form-error" role="alert">
          {t(pushError)}
        </p>
      )}
      {!user.demo && Capacitor.getPlatform() === 'android' && (push.denied || pushError) && (
        <button
          type="button"
          className="text-link"
          onClick={() => openPushSettings().catch((error) => setPushError(error.message))}
        >
          {t('Abrir ajustes de notificaciones')}
        </button>
      )}
      <p className="hint">
        {t(
          'Activa las notificaciones en cada dispositivo para recibir avisos de mensajes y citas. El contenido de tus conversaciones no aparece en la pantalla bloqueada.',
        )}
      </p>
      <h4>{t('PRIVACIDAD')}</h4>
      <div className="beta-group">
        <Toggle
          label={t('Ocultar mi partido')}
          hint={t('Se oculta también en las sugerencias')}
          checked={s.hideParty}
          onChange={(hideParty) => saveSettings({ hideParty })}
        />
        <Toggle
          label={t('Ocultar mi fe')}
          hint={t('Nadie la ve en tu perfil público')}
          checked={s.hideFaith}
          onChange={(hideFaith) => saveSettings({ hideFaith })}
        />
        <div className="beta-row">
          <span>
            <b>{t('Distancia y ubicación')}</b>
            <small>{t('En esta beta se usa tu ciudad. No recogemos GPS.')}</small>
          </span>
          <MapPin size={18} />
        </div>
        <Row
          title={t('Usuarios bloqueados')}
          onClick={async () => {
            try {
              setBlocked(await api('/me/blocked'));
              setShowBlocked(true);
            } catch (e) {
              notify(e.message, true);
            }
          }}
        />
      </div>
      {adsAvailable() && (
        <>
          <h4>{t('PUBLICIDAD EN MÓVIL')}</h4>
          <div className="beta-group">
            <Row
              title={t('Privacidad de anuncios')}
              hint={t('Anuncios no personalizados; también puedes retirar tu consentimiento aquí.')}
              onClick={onAdPrivacy}
            />
          </div>
        </>
      )}
      <h4>{t('AYUDA Y LEGAL')}</h4>
      <div className="beta-group">
        {updatesAvailable() && (
          <Row
            title={t('Buscar actualizaciones')}
            hint={t(
              'Se buscan automáticamente al abrir la app. La descarga no interrumpe tus conversaciones.',
            )}
            onClick={() => window.dispatchEvent(new CustomEvent('onlyfachos:check-update'))}
          />
        )}
        <Row title={t('Normas y condiciones')} onClick={() => onLegal('terms')} />
        <Row title={t('Política de privacidad')} onClick={() => onLegal('privacy')} />
        <Row title={t('Contactar soporte')} onClick={() => onService('support')} />
        <Row title={t('Descargar mis datos')} onClick={exportData} />
      </div>
      <Button className="secondary" onClick={logout}>
        {t('Cerrar sesión en este dispositivo')}
      </Button>
      <button
        className="text-link"
        onClick={() => {
          if (window.confirm(t('¿Quieres cerrar la sesión en todos tus dispositivos?')))
            logout(true);
        }}
      >
        {t('Cerrar todas las sesiones')}
      </button>
      <button className="text-link danger-text" onClick={onDelete}>
        {t('Eliminar mi cuenta')}
      </button>
      {showBlocked && (
        <Modal title={t('USUARIOS BLOQUEADOS')} onClose={() => setShowBlocked(false)}>
          {blocked?.length ? (
            blocked.map((p) => (
              <div className="beta-row" key={p.id}>
                <Photo profile={p} className="avatar" />
                <b>{p.name}</b>
                <button disabled={working} className="text-link" onClick={() => unblock(p.id)}>
                  {t('Desbloquear')}
                </button>
              </div>
            ))
          ) : (
            <p>{t('No tienes perfiles bloqueados.')}</p>
          )}
        </Modal>
      )}
    </section>
  );
}
export function BetaService({ kind, onClose, notify }) {
  const [text, setText] = useState(''),
    [sent, setSent] = useState(false),
    [busy, setBusy] = useState(false);
  const support = kind === 'support',
    verification = kind === 'verification';
  async function send(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/me/feedback', {
        method: 'POST',
        body: {
          kind,
          text: support
            ? text
            : verification
              ? 'Me interesa la verificación de perfil.'
              : 'Me interesa OnlyFachos PRO.',
        },
      });
      setSent(true);
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={
        support
          ? t('CONTACTAR SOPORTE')
          : verification
            ? t('VERIFICA QUE ERES TÚ')
            : t('ONLYFACHOS PRO')
      }
      className="service-modal"
      onClose={onClose}
    >
      <span className="label-strip">{t('BETA 1')}</span>
      {verification ? (
        <Camera size={45} />
      ) : support ? (
        <MessageCircle size={45} />
      ) : (
        <Sparkles size={45} />
      )}
      <h1>
        {support
          ? t('TE LEEMOS.')
          : verification
            ? t('PERSONAS REALES.')
            : t('MÁS CONEXIONES. MÁS TÚ.')}
      </h1>
      <p>
        {support
          ? t(
              'Cuéntanos el problema o una idea. Tu mensaje queda en la bandeja privada del operador. No adjuntes contraseñas ni documentos.',
            )
          : verification
            ? t(
                'Estamos preparando una verificación segura. Todavía no hay proveedor activo: no pedimos selfies ni documentos y no concedemos insignias. Puedes seguir usando la app.',
              )
            : t(
                'La beta es gratuita. Estamos evaluando filtros avanzados, estadísticas y personalización. Aún no hay planes, pagos ni suscripciones activas.',
              )}
      </p>
      {!support && !verification && (
        <div className="beta-group">
          <div className="beta-row">
            <b>{t('Referentes compartidos')}</b>
            <span>{t('Incluido en beta')}</span>
          </div>
          <div className="beta-row">
            <b>{t('Chat directo y citas')}</b>
            <Check size={18} />
          </div>
          <div className="beta-row">
            <b>{t('Visitas a tu perfil')}</b>
            <Check size={18} />
          </div>
        </div>
      )}
      <form className="form" onSubmit={send}>
        {support && (
          <label>
            {t('Tu mensaje')}
            <textarea
              required
              minLength={5}
              maxLength={2000}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
        )}
        {sent ? (
          <p role="status">
            {support
              ? t('Mensaje registrado. Puedes cerrar esta ventana.')
              : t('Interés registrado. Gracias por ayudarnos a definir lo que viene.')}
          </p>
        ) : (
          <Button disabled={busy}>{support ? t('ENVIAR MENSAJE') : t('ME INTERESA')}</Button>
        )}
        <button type="button" className="text-link" onClick={onClose}>
          {t('Seguir explorando')}
        </button>
      </form>
    </Modal>
  );
}
export function BetaFilters({ filters, onApply }) {
  const [d, set] = useState(filters),
    [count, setCount] = useState(null),
    [error, setError] = useState('');
  useEffect(() => {
    let alive = true;
    setCount(null);
    const t = setTimeout(() => {
      api('/community/profiles?' + new URLSearchParams({ ...d, limit: 1 }))
        .then((r) => {
          if (alive) {
            setCount(r.total);
            setError('');
          }
        })
        .catch((e) => {
          if (alive) setError(e.message);
        });
    }, 250);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [d]);
  return (
    <form
      className="form beta-filters"
      onSubmit={(e) => {
        e.preventDefault();
        onApply(d);
      }}
    >
      <span className="label-strip">{t('A TU MEDIDA')}</span>
      <h4>
        {t('EDAD · ')}
        {d.minAge} — {d.maxAge}
        {t(' AÑOS')}
      </h4>
      <label>
        {t('Desde ')}
        {d.minAge}
        <input
          type="range"
          min={18}
          max={100}
          value={d.minAge}
          onChange={(e) =>
            set({ ...d, minAge: +e.target.value, maxAge: Math.max(+e.target.value, +d.maxAge) })
          }
        />
      </label>
      <label>
        {t('Hasta ')}
        {d.maxAge}
        <input
          type="range"
          min={d.minAge}
          max={100}
          value={d.maxAge}
          onChange={(e) => set({ ...d, maxAge: +e.target.value })}
        />
      </label>
      <label>
        {t('Quiero conocer')}
        <select value={d.gender} onChange={(e) => set({ ...d, gender: e.target.value })}>
          <option value="todos">{t('Todas las personas')}</option>
          <option value="mujer">{t('Mujeres')}</option>
          <option value="hombre">{t('Hombres')}</option>
        </select>
      </label>
      <label>
        {t('Ciudad')}
        <input
          maxLength={60}
          placeholder={t('Cualquier ciudad')}
          value={d.city}
          onChange={(e) => set({ ...d, city: e.target.value })}
        />
      </label>
      <p className="hint">
        {t('«Cerca» usa tu misma ciudad. La distancia en kilómetros todavía no está disponible.')}
      </p>
      {[
        [
          'current',
          'Corriente',
          [
            'Libertario',
            'Libertaria',
            'Liberal clásico',
            'Liberal clásica',
            'Conservador',
            'Conservadora',
          ],
        ],
        ['faith', 'Fe', ['Sí', 'No', 'En búsqueda']],
        ['children', 'Hijos', ['Sí', 'Ya tengo', 'Algún día', 'No']],
      ].map(([key, label, choices]) => (
        <label key={key}>
          {t(label)}
          <select value={d[key] || ''} onChange={(e) => set({ ...d, [key]: e.target.value })}>
            <option value="">{t('Cualquiera')}</option>
            {choices.map((v) => (
              <option key={v} value={v}>
                {t(v)}
              </option>
            ))}
          </select>
        </label>
      ))}
      <Toggle
        label={t('Referentes en común')}
        checked={d.shared === 'true'}
        onChange={(v) => set({ ...d, shared: String(v) })}
      />
      <Toggle
        label={t('Solo verificados')}
        hint={t('Aún no hay verificación activa en esta beta')}
        checked={d.verified === 'true'}
        onChange={(v) => set({ ...d, verified: String(v) })}
      />
      {error && <p role="alert">{t(error)}</p>}
      <Button>
        {t('VER ')}
        {count ?? '…'}
        {t(' PERFILES')}
      </Button>
      <button
        type="button"
        className="text-link"
        onClick={() =>
          set({
            minAge: 18,
            maxAge: 60,
            gender: 'todos',
            city: '',
            current: '',
            faith: '',
            children: '',
            shared: 'false',
            verified: 'false',
          })
        }
      >
        {t('Restablecer filtros')}
      </button>
    </form>
  );
}
