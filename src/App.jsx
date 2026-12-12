import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  Coffee,
  Download,
  LoaderCircle,
  LogOut,
  MessageCircle,
  MoreHorizontal,
  Moon,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  UserRound,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { api, setToken, restoreToken, logoutSession } from './api';
import { listenPush, forgetPush } from './push';
import {
  googleLogin,
  listenGoogle,
  startAds,
  stopAds,
  pauseAds,
  privacyAds,
  setScreenCaptureProtection,
  reportStartup,
  pendingGoogleRegistration,
  rememberGoogleRegistration,
  clearGoogleRegistration,
} from './mobile';
import { registrationDrafts } from './onboarding-store';
import { Button, Modal, Photo, Safety, Legal, locationLabel } from './Shared';
import Onboarding from './Onboarding';
import Conversations from './Conversations';
import { BetaAccount, BetaSettings, BetaService, BetaFilters, ProfileDetail } from './BetaPages';
import LanguagePicker, { useLanguage } from './LanguagePicker';
import { getLanguage, setLanguage, t, translateCommon } from './locale.mjs';
import PasswordRecovery from './PasswordRecovery';
import EmailVerification from './EmailVerification';
import AffiliatePanel from './AffiliatePanel';
import { GOOGLE_PLAY_LISTING } from './play-links.mjs';
import { referralCodeFrom } from './referrals.mjs';
import { communityCardContent, CARD_TAG_LIMIT } from './community-card.mjs';
import { isIosPwaPath } from './ios-pwa.mjs';
import AdverticaBanner from './AdverticaBanner';
import ProfileCompletionNotice from './ProfileCompletionNotice';
import { localizeFormValidation } from './form-validation.mjs';
import { pendingGoogleRequest } from './google-pending.mjs';
import { isPasswordRecoveryPath, isEmailVerificationPath } from './app-routes.mjs';
import { useAppPresence } from './useAppPresence';
export function Wordmark() {
  return (
    <span className="wordmark">
      {t('ONLY')}
      <span>{t('FACHOS')}</span>
    </span>
  );
}
const DEFAULT = {
  minAge: 18,
  maxAge: 60,
  gender: 'todos',
  city: '',
  current: '',
  faith: '',
  children: '',
  shared: 'false',
  verified: 'false',
};
const MODES = [
  ['all', 'Para ti'],
  ['online', 'En línea'],
  ['shared', 'Ven lo mismo'],
  ['near', 'Cerca'],
];
const NAV = [
  ['community', Users, 'Comunidad'],
  ['chat', MessageCircle, 'Chats'],
  ['profile', UserRound, 'Perfil'],
];
export function ProfileCard({ profile: p, onWrite, onSafety, onOpen }) {
  const c = p.community || {},
    photos = c.photos?.length ? c.photos : p.photo ? [p.photo] : [];
  const { facts, consumption } = communityCardContent(p);
  return (
    <article
      className="profile-card community-card"
      id={'person-' + p.id}
      aria-labelledby={'name-' + p.id}
    >
      <header className="profile-card-heading">
        <span className={'profile-avatar' + (p.online ? ' is-online' : '')}>
          <Photo profile={p} className="avatar" />
          {p.online && <i aria-label={p.demo ? t('En línea en la demo') : t('En línea')} />}
        </span>
        <div className="profile-name">
          <h2 id={'name-' + p.id}>
            <button className="profile-open" onClick={() => onOpen?.(p)}>
              {p.name}, {p.age}
              {p.demo && <small>{t('DEMO')}</small>}
            </button>
          </h2>
          <p>
            {p.occupation || t('Con ganas de conversar')} · {locationLabel(p)}
          </p>
        </div>
        <Button
          className="write-button"
          aria-label={t('Escribir a ') + p.name}
          onClick={() => onWrite(p)}
        >
          <MessageCircle size={14} />
          {t(' Escribir')}
        </Button>
      </header>
      <div className={'profile-gallery gallery-' + Math.min(3, photos.length)}>
        {photos.length ? (
          photos
            .slice(0, 3)
            .map((photo, i) => (
              <img
                key={photo + i}
                loading="lazy"
                src={photo}
                alt={
                  p.demo && i
                    ? t('Plan ilustrativo de ') + p.name
                    : t('Foto ') + (i + 1) + t(' de ') + p.name
                }
              />
            ))
        ) : (
          <Photo profile={p} />
        )}
      </div>
      <div className="profile-card-body">
        <p className="profile-bio">
          {p.bio || t('Todavía está preparando su presentación. Rompe el hielo con un hola.')}
        </p>
        {!!p.common?.length && (
          <div className="common-row">
            <strong>
              {p.common.length} {t('EN COMÚN')}
            </strong>
            <div>
              {p.common.slice(0, 4).map((v) => (
                <span key={v}>{translateCommon(v)}</span>
              ))}
            </div>
          </div>
        )}
        <dl className="profile-facts">
          {facts.map(([label, value]) => (
            <div key={t(label)}>
              <dt>{t(label)}</dt>
              <dd>{t(value) || t('Sin compartir')}</dd>
            </div>
          ))}
        </dl>
        <div className="consumption">
          {consumption.map(([label, items]) => (
            <div key={t(label)}>
              <strong>{t(label)}</strong>
              <div>
                {items.slice(0, CARD_TAG_LIMIT).map((v) => (
                  <span key={v}>{v}</span>
                ))}
                {items.length > CARD_TAG_LIMIT && (
                  <button
                    className="consumption-more"
                    aria-label={t('Ver más en el perfil de ') + p.name + ' · ' + t(label)}
                    onClick={() => onOpen?.(p)}
                  >
                    +{items.length - CARD_TAG_LIMIT}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        <footer className="community-card-footer">
          <button className="text-link" onClick={() => onOpen?.(p)}>
            {t('Ver perfil completo')} <ArrowRight size={14} />
          </button>
          <button
            className="icon-button"
            aria-label={t('Opciones de ') + p.name}
            onClick={() => onSafety(p)}
          >
            <MoreHorizontal size={18} />
          </button>
        </footer>
      </div>
    </article>
  );
}
function Access({
  options,
  notify,
  onLogin,
  onRegister,
  onVerificationRequired,
  onLegal,
  onRecover,
  initialLogin,
}) {
  const [rememberMe, setRememberMe] = useState(true);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [login, setLogin] = useState(Boolean(initialLogin)),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    setError('');
    const data = { ...Object.fromEntries(new FormData(e.currentTarget)), rememberMe };
    if (!login) return onRegister(data);
    setBusy(true);
    try {
      await onLogin(await api('/auth/login', { method: 'POST', body: data }));
    } catch (e) {
      if (e.code === 'EMAIL_VERIFICATION_REQUIRED') {
        onVerificationRequired?.(data.email);
        return;
      }
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="access-layout">
      <section className="access-editorial">
        <Wordmark />
        <div className="access-copy">
          <p className="eyebrow">
            <i />
            {t(' +18 · SIN SWIPES · SOLO CONVERSACIÓN')}
          </p>
          <h1>
            {t('CONOCE GENTE')}
            <br />
            <mark>{t('BASADA')}</mark>
            <span className="red-asterisk">✳</span>
          </h1>
          <p>
            {t(
              'Scrollea perfiles, mira a quién ve, qué lee y qué piensa. Si te convence, escríbele.',
            )}
          </p>
          <div className="access-steps">
            <span>
              01 <b>{t('SCROLLEA')}</b>
            </span>
            <span>
              02 <b>{t('CONVERSA')}</b>
            </span>
            <span>
              03 <b>{t('QUEDA')}</b>
            </span>
          </div>
        </div>
        <span className="access-note">{t('Las buenas ideas merecen una buena compañía.')}</span>
      </section>
      <section className="access-form">
        <span className="label-strip">
          {login ? t('TU COMUNIDAD TE ESPERA') : t('AQUÍ EMPIEZA LA CONVERSACIÓN')}
        </span>
        <h2>{login ? t('HOLA, BASADO.') : t('SIN RODEOS.')}</h2>
        <form className="form" onSubmit={submit}>
          <button
            type="button"
            className="social-login"
            onClick={() => notify('Apple aún no está habilitado. Puedes continuar con tu correo.')}
          >
            ● <span>{t('Continuar con Apple')}</span>
          </button>
          <button
            type="button"
            className="social-login google"
            disabled={busy || googleBusy || !options.googleEnabled}
            aria-describedby={!options.googleEnabled ? 'google-setup-status' : undefined}
            onClick={async () => {
              setGoogleBusy(true);
              try {
                if (!options.googleEnabled)
                  return notify('Google aún no está habilitado. Puedes continuar con tu correo.');
                await googleLogin(rememberMe);
              } catch (e) {
                notify(e.message, true);
              } finally {
                setGoogleBusy(false);
              }
            }}
          >
            {googleBusy ? <LoaderCircle className="spin" size={18} /> : <b>G</b>}
            <span>{t('Continuar con Google')}</span>
          </button>
          {!options.googleEnabled && (
            <p id="google-setup-status" className="hint" role="status">
              {t('El acceso con Google está en preparación. Puedes entrar con tu correo.')}
            </p>
          )}
          <div className="form-divider">
            <span />
            {t('O CON CORREO')}
            <span />
          </div>
          <label>
            {t('Correo')}
            <input
              name="email"
              type="email"
              required
              maxLength={160}
              placeholder={t('tu@correo.com')}
              autoComplete="email"
            />
          </label>
          <label>
            {t('Contraseña')}
            <input
              name="password"
              type="password"
              required
              minLength={login ? 1 : 10}
              maxLength={128}
              placeholder={login ? t('Tu contraseña') : t('Mínimo 10 caracteres')}
              autoComplete={login ? 'current-password' : 'new-password'}
            />
          </label>
          <label className="checkbox-label remember-session">
            <input
              type="checkbox"
              name="rememberMe"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              aria-describedby="remember-session-help"
            />
            <span>
              {t('Mantener mi sesión en este dispositivo')}
              <small id="remember-session-help">
                {t('Hasta 30 días. Desmárcalo si usas un dispositivo compartido.')}
              </small>
            </span>
          </label>
          {login && (
            <button type="button" className="text-link" onClick={onRecover}>
              {t('Olvidé mi contraseña')}
            </button>
          )}
          {error && (
            <p className="form-error" role="alert">
              {t(error)}
            </p>
          )}
          <Button disabled={busy}>
            {busy ? (
              <LoaderCircle className="spin" />
            ) : login ? (
              t('INICIAR SESIÓN')
            ) : (
              t('CREAR CUENTA')
            )}
          </Button>
          <p className="auth-switch">
            {login ? t('¿Primera vez por aquí?') : t('¿Ya tienes cuenta?')}{' '}
            <button
              type="button"
              onClick={() => {
                setLogin(!login);
                setError('');
              }}
            >
              {login ? t('Crea tu cuenta') : t('Inicia sesión')}
            </button>
          </p>
          <p className="hint">
            {t('Solo mayores de 18 años. Revisa los')}{' '}
            <button type="button" className="inline-link" onClick={() => onLegal('terms')}>
              {t('Términos')}
            </button>{' '}
            {t('y la')}{' '}
            <button type="button" className="inline-link" onClick={() => onLegal('privacy')}>
              {t('Política de privacidad')}
            </button>
            .
          </p>
        </form>
        {options.demoEnabled && (
          <button
            className="demo-entry"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onLogin(await api('/auth/demo', { method: 'POST', body: { rememberMe } }));
              } catch (e) {
                notify(e.message, true);
              } finally {
                setBusy(false);
              }
            }}
          >
            {t('Explorar la demostración ')}
            <ArrowRight size={16} />
          </button>
        )}
      </section>
    </div>
  );
}
function EmailVerificationReturn({ status, onBack, onRetry }) {
  const success = status === 'success';
  const pending = !status;
  return (
    <section className="recovery-panel" aria-labelledby="verification-return-title">
      <div className="recovery-icon">
        {pending ? <LoaderCircle className="spin" /> : success ? <Check /> : <X />}
      </div>
      <span className="label-strip">{t('ACTIVA TU CUENTA')}</span>
      <h1 id="verification-return-title">
        {t(
          pending
            ? 'VERIFICANDO CORREO'
            : success
              ? 'CORREO CONFIRMADO'
              : status === 'retry'
                ? 'No pudimos conectar con OnlyFachos.'
                : 'ENLACE NO VÁLIDO',
        )}
      </h1>
      <p role={pending ? 'status' : 'alert'}>
        {t(
          pending
            ? 'Estamos comprobando tu enlace. No se iniciará ninguna sesión automáticamente.'
            : success
              ? 'Tu correo quedó confirmado. Ya puedes iniciar sesión con tu contraseña.'
              : status === 'retry'
                ? 'Revisa tu conexión e inténtalo de nuevo.'
                : 'El enlace no es válido o ya venció. Solicita una confirmación nueva desde el acceso.',
        )}
      </p>
      {status === 'retry' && (
        <button className="button" onClick={onRetry}>
          {t('Reintentar')}
        </button>
      )}
      {!pending && (
        <a className="button" href="/app">
          {t('IR A INICIAR SESIÓN')}
        </a>
      )}
      <button className="text-link recovery-back" type="button" onClick={onBack}>
        <ArrowLeft size={16} />
        {t('Volver a iniciar sesión')}
      </button>
    </section>
  );
}
export default function App({ demoOnly = false }) {
  const [pwaMode] = useState(isIosPwaPath);
  const [invitationCode] = useState(() => new URLSearchParams(location.search).get('ref') || '');
  const [recovery, setRecovery] = useState(() =>
    isPasswordRecoveryPath(location.pathname)
      ? { token: new URLSearchParams(location.hash.slice(1)).get('token') ?? undefined }
      : null,
  );
  const [verificationLink, setVerificationLink] = useState(() => {
    if (!isEmailVerificationPath(location.pathname)) return null;
    const fragment = new URLSearchParams(location.hash.slice(1));
    return { token: fragment.get('token') ?? '', lang: fragment.get('lang') };
  });
  const [verificationRequired, setVerificationRequired] = useState(null);
  const [loginRequested, setLoginRequested] = useState(
    () => new URLSearchParams(location.search).get('registro') !== '1',
  );
  useEffect(() => {
    const syncRecovery = () => {
      if (isPasswordRecoveryPath(location.pathname)) {
        const fragment = new URLSearchParams(location.hash.slice(1));
        setRecovery({ token: fragment.get('token') ?? undefined });
        setVerificationLink(null);
        const lang = fragment.get('lang');
        if (['es', 'en', 'de'].includes(lang)) setLanguage(lang);
      } else if (isEmailVerificationPath(location.pathname)) {
        const fragment = new URLSearchParams(location.hash.slice(1));
        setRecovery(null);
        setVerificationLink({ token: fragment.get('token') ?? '', lang: fragment.get('lang') });
        const lang = fragment.get('lang');
        if (['es', 'en', 'de'].includes(lang)) setLanguage(lang);
      } else {
        setRecovery(null);
        setVerificationLink(null);
      }
    };
    syncRecovery();
    window.addEventListener('hashchange', syncRecovery);
    window.addEventListener('popstate', syncRecovery);
    return () => {
      window.removeEventListener('hashchange', syncRecovery);
      window.removeEventListener('popstate', syncRecovery);
    };
  }, []);
  const language = useLanguage();
  useEffect(() => localizeFormValidation(document, t), []);
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t('OnlyFachos — Sin swipes. Solo conversación');
  }, [language]);
  const [user, setUser] = useState(null),
    [options, setOptions] = useState({}),
    [bootPhase, setBootPhase] = useState('session'),
    [ready, setReady] = useState(false),
    [initError, setInitError] = useState('');
  const [tab, setTab] = useState('community'),
    [mode, setMode] = useState('all'),
    [search, setSearch] = useState(''),
    [query, setQuery] = useState(''),
    [filters, setFilters] = useState(DEFAULT);
  const [feed, setFeed] = useState({ profiles: [], online: [], hasMore: false }),
    [feedBusy, setFeedBusy] = useState(false),
    [feedError, setFeedError] = useState(''),
    [pageError, setPageError] = useState(''),
    [reload, setReload] = useState(0);
  const [conversations, setConversations] = useState([]),
    [active, setActive] = useState(null),
    [modal, setModal] = useState(null),
    [wizard, setWizard] = useState(null),
    [busy, setBusy] = useState(false),
    [toast, setToast] = useState(null);
  const [findPerson, setFindPerson] = useState(null);
  const [profileView, setProfileView] = useState(null),
    [settingsOpen, setSettingsOpen] = useState(false),
    [service, setService] = useState(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState('');
  useAppPresence(user, profileView || settingsOpen ? 'profile' : tab);
  useEffect(() => setDeleteConfirmation(''), [modal]);
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('onlyfachos:update-safe', {
        detail:
          ready &&
          !initError &&
          !wizard &&
          !modal &&
          !recovery &&
          !verificationLink &&
          !verificationRequired &&
          !service &&
          !profileView &&
          !settingsOpen &&
          tab !== 'chat',
      }),
    );
  }, [
    ready,
    initError,
    !!wizard,
    !!modal,
    !!recovery,
    !!verificationLink,
    !!verificationRequired,
    !!service,
    !!profileView,
    settingsOpen,
    tab,
  ]);
  useEffect(() => {
    if (!ready || !verificationLink || verificationLink.status) return;
    let alive = true;
    if (!/^[a-f0-9]{64}$/.test(verificationLink.token)) {
      setVerificationLink((current) => (current ? { ...current, status: 'error' } : current));
      return;
    }
    api('/auth/verify-email', {
      method: 'POST',
      body: { token: verificationLink.token },
    })
      .then(() => {
        if (alive) setVerificationLink((current) => ({ ...current, status: 'success' }));
      })
      .catch((error) => {
        if (alive)
          setVerificationLink((current) => ({
            ...current,
            status: error.status === 400 ? 'error' : 'retry',
          }));
      });
    return () => {
      alive = false;
    };
  }, [ready, verificationLink?.token, verificationLink?.status]);
  async function saveSettings(patch) {
    try {
      const result = await api('/me/settings', { method: 'PUT', body: patch });
      setUser(result);
      setReload((v) => v + 1);
    } catch (e) {
      notify(e.message, true);
    }
  }
  async function openProfile(p) {
    try {
      const result = await api('/people/' + p.id);
      setProfileView(result);
      if (p.id !== user.id) await api('/people/' + p.id + '/visit', { method: 'POST' });
    } catch (e) {
      notify(e.message, true);
    }
  }
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('onlyfachos-theme') || 'auto';
    } catch {
      return 'auto';
    }
  });
  function toggleTheme() {
    const appearance = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    setTheme(appearance);
    if (user) saveSettings({ appearance });
  }
  const sentinel = useRef(null),
    version = useRef(0),
    toastTimer = useRef(),
    scroll = useRef(0),
    chatOrigin = useRef('chat'),
    sessionExpired = useRef(false);
  function notify(message, error = false) {
    clearTimeout(toastTimer.current);
    setToast({ message: t(message), error });
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }
  async function signedIn(r) {
    await setToken(r.token, r.session);
    if (!r.user.demo) {
      // Cleanup must not hold a completed sign-in behind a native bridge.
      registrationDrafts.clear().catch(() => {});
      clearGoogleRegistration().catch(() => {});
    }
    setUser(r.user);
    if (r.user.settings?.appearance) setTheme(r.user.settings.appearance);
    if (r.user.settings?.language) setLanguage(r.user.settings.language);
    setTab('community');
    setWizard(null);
    setFilters({ ...DEFAULT, gender: r.user.lookingFor });
    setActive(null);
    setReload((v) => v + 1);
  }
  async function openGoogleWizard(pending, isCurrent = () => true) {
    const draft = await registrationDrafts.load().catch(() => null);
    if (!isCurrent()) return;
    const matching = draft?.identity?.email === pending.identity.email;
    if (draft && !matching) await registrationDrafts.clear().catch(() => {});
    await rememberGoogleRegistration(pending);
    if (!isCurrent()) return;
    setWizard({ type: 'google', ...pending, initialData: matching ? draft : null });
  }
  async function resumeGoogleWizard(isCurrent, returned = false) {
    setBootPhase('google-storage');
    const stored = await pendingGoogleRegistration().catch(() => null);
    if (!isCurrent()) return;
    const draft = await registrationDrafts.load().catch(() => null);
    if (!isCurrent()) return;
    const restoreDraft = () => {
      if (isCurrent() && draft?.identity?.email)
        setWizard({
          type: 'google',
          identity: draft.identity,
          initialData: draft,
          rememberMe: draft.rememberMe,
          reauthenticate: true,
        });
    };
    const request = pendingGoogleRequest(stored, {
      native: Capacitor.isNativePlatform(),
      returned,
      hasDraft: !!draft?.identity?.email,
    });
    if (!request) return restoreDraft();
    try {
      setBootPhase('google-pending');
      const pending = await api('/auth/google/pending', request);
      if (!isCurrent()) return;
      await openGoogleWizard(
        { ...pending, ...(stored?.ticket ? { ticket: stored.ticket } : {}) },
        isCurrent,
      );
    } catch (error) {
      if (error.status !== 404) throw error;
      restoreDraft();
    }
  }
  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const value = theme === 'auto' ? (media.matches ? 'dark' : 'light') : theme;
      document.documentElement.dataset.theme = value;
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', value === 'dark' ? '#0d0d11' : '#f2efe6');
    };
    apply();
    media.addEventListener('change', apply);
    try {
      localStorage.setItem('onlyfachos-theme', theme);
    } catch {}
    return () => media.removeEventListener('change', apply);
  }, [theme]);
  useEffect(() => {
    let alive = true,
      unlisten,
      initialized = false;
    const startupTimer = setTimeout(() => {
      if (!alive) return;
      alive = false;
      setInitError(
        t(
          'El inicio está tardando demasiado. Tu sesión y tus datos siguen guardados. Comprueba la conexión y vuelve a intentarlo.',
        ),
      );
      setReady(true);
    }, 25_000);
    (async () => {
      try {
        setBootPhase('session');
        await restoreToken();
      } catch (error) {
        clearTimeout(startupTimer);
        if (alive) {
          setInitError(
            t(
              'No pudimos restaurar el acceso guardado. Tus datos siguen guardados. Vuelve a intentarlo.',
            ),
          );
          setReady(true);
        }
        return;
      }
      if (!alive) return;
      try {
        setBootPhase('options');
        const config = await api('/options');
        if (!alive) return;
        setOptions(config);
        const q = new URLSearchParams(location.search);
        if (demoOnly) {
          const demo = await api('/auth/demo', { method: 'POST', body: { rememberMe: false } });
          if (alive) await signedIn(demo);
        } else if (q.get('google') === 'complete') {
          if (alive) await resumeGoogleWizard(() => alive, true);
        } else if (
          !isPasswordRecoveryPath(location.pathname) &&
          !isEmailVerificationPath(location.pathname)
        ) {
          try {
            setBootPhase('account');
            const me = await api('/me');
            if (alive) {
              setUser(me);
              if (me.settings?.appearance) setTheme(me.settings.appearance);
              if (me.settings?.language) setLanguage(me.settings.language);
              setFilters({ ...DEFAULT, gender: me.lookingFor });
              if (location.pathname === '/eliminar-cuenta') setTab('profile');
              if (q.get('open') === 'chats') setTab('chat');
            }
          } catch (error) {
            if (error.status !== 401) throw error;
            if (alive) await resumeGoogleWizard(() => alive);
          }
        }
        if (!alive) return;
        if (q.get('google') === 'linked') {
          setTab('profile');
          setSettingsOpen(true);
          notify('Google quedó vinculado a tu cuenta existente.');
        }
        if (q.get('oauth_error')) notify(q.get('oauth_error'), true);
        if (q.has('google') || q.has('oauth_error') || q.has('open'))
          history.replaceState({}, '', location.pathname === '/' ? '/app' : location.pathname);
        if (location.pathname === '/privacidad') setModal('privacy');
        if (location.pathname === '/terminos') setModal('terms');
        if (location.pathname === '/seguridad-infantil') setModal('child-safety');
        if (location.pathname === '/eliminar-cuenta') setModal('account-deletion');
        initialized = true;
      } catch (e) {
        if (alive) setInitError(e.message);
      } finally {
        clearTimeout(startupTimer);
        if (alive) setReady(true);
      }
      // Restore the saved session before consuming a cold-start OAuth link.
      // Otherwise restoreToken() can overwrite a just-completed Google login.
      if (!alive || demoOnly || !initialized) return;
      try {
        const cleanup = await listenGoogle(
          async (r) => {
            if (r.linked) {
              setUser(await api('/me'));
              notify('Google quedó vinculado a tu cuenta existente.');
            } else if (r.ticket) await openGoogleWizard(r);
            else await signedIn(r);
          },
          (m) => notify(m, true),
        );
        if (alive) unlisten = cleanup;
        else cleanup();
      } catch (error) {
        if (alive) notify(error.message, true);
      }
    })();
    return () => {
      alive = false;
      clearTimeout(startupTimer);
      unlisten?.();
      clearTimeout(toastTimer.current);
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    reportStartup(
      initError
        ? 'error'
        : recovery
          ? 'recovery'
          : user
            ? 'community'
            : wizard
              ? 'onboarding'
              : 'access',
    ).catch(() => {});
  }, [ready, initError, Boolean(user), Boolean(wizard), Boolean(recovery)]);
  useEffect(() => {
    const t = setTimeout(() => setQuery(search), 250);
    return () => clearTimeout(t);
  }, [search]);
  async function refresh() {
    const items = await api('/conversations');
    setConversations(items);
    return items;
  }
  useEffect(() => {
    if (!user) return;
    refresh().catch((e) => notify(e.message, true));
    const t = setInterval(() => refresh().catch(() => {}), 10000);
    return () => clearInterval(t);
  }, [user?.id]);
  useEffect(() => {
    if (!user || user.demo) return;
    let alive = true,
      cleanup;
    listenPush(user.id, () => {
      setTab('chat');
      setActive(null);
    })
      .then((fn) => {
        if (alive) cleanup = fn;
        else fn();
      })
      .catch(() => {});
    const received = () => refresh().catch(() => {});
    window.addEventListener('onlyfachos:push-received', received);
    return () => {
      alive = false;
      cleanup?.();
      window.removeEventListener('onlyfachos:push-received', received);
    };
  }, [user?.id]);
  useEffect(() => {
    // Keep ads away from private chats, forms, safety dialogs and authentication.
    const allowed =
      ready &&
      user &&
      (!user.demo || import.meta.env.VITE_ADMOB_TEST_MODE !== 'false') &&
      tab === 'community' &&
      !wizard &&
      !modal &&
      !profileView &&
      !settingsOpen &&
      !findPerson &&
      !service &&
      !recovery;
    let timer;
    const sync = () => {
      clearTimeout(timer);
      const editing = document.activeElement?.matches(
        'input, textarea, select, [contenteditable="true"]',
      );
      if (!allowed || document.visibilityState === 'hidden' || editing) pauseAds().catch(() => {});
      else timer = setTimeout(() => startAds({ silent: true }).catch(() => {}), 1500);
    };
    sync();
    window.addEventListener('resize', sync);
    document.addEventListener('visibilitychange', sync);
    document.addEventListener('focusin', sync);
    const afterBlur = () => queueMicrotask(sync);
    document.addEventListener('focusout', afterBlur);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', sync);
      document.removeEventListener('visibilitychange', sync);
      document.removeEventListener('focusin', sync);
      document.removeEventListener('focusout', afterBlur);
      pauseAds().catch(() => {});
    };
  }, [
    ready,
    user?.id,
    tab,
    !!wizard,
    !!modal,
    !!profileView,
    !!service,
    !!recovery,
    settingsOpen,
    !!findPerson,
  ]);
  useEffect(() => {
    setScreenCaptureProtection(Boolean(user)).catch(() => {});
  }, [user?.id]);
  useEffect(() => {
    if (!user) {
      sessionExpired.current = false;
      return;
    }
    const expire = () => {
      if (sessionExpired.current) return;
      sessionExpired.current = true;
      stopAds().catch(() => {});
      forgetPush().catch(() => {});
      setToken('').catch(() => {});
      setUser(null);
      setConversations([]);
      setFeed({ profiles: [], online: [], hasMore: false });
      setActive(null);
      setModal(null);
      setWizard(null);
      setProfileView(null);
      setService(null);
      setSettingsOpen(false);
      notify('Tu sesión caducó. Vuelve a iniciar sesión.', true);
    };
    window.addEventListener('onlyfachos:auth-expired', expire);
    return () => window.removeEventListener('onlyfachos:auth-expired', expire);
  }, [user?.id]);
  const params = new URLSearchParams({ ...filters, mode, q: query }).toString();
  useEffect(() => {
    if (!user) return;
    const v = ++version.current;
    setFeedBusy(true);
    setFeedError('');
    setPageError('');
    api('/community/profiles?' + params)
      .then((r) => {
        if (v === version.current) setFeed({ ...r, requestKey: params });
      })
      .catch((e) => {
        if (v === version.current) setFeedError(e.message);
      })
      .finally(() => {
        if (v === version.current) setFeedBusy(false);
      });
  }, [user?.id, params, reload]);
  async function more() {
    if (feedBusy || !feed.hasMore) return;
    const v = version.current;
    setFeedBusy(true);
    setPageError('');
    try {
      const r = await api('/community/profiles?' + params + '&offset=' + feed.nextOffset);
      if (v === version.current)
        setFeed((f) => ({
          ...r,
          requestKey: params,
          profiles: [
            ...f.profiles,
            ...r.profiles.filter((p) => !f.profiles.some((s) => s.id === p.id)),
          ],
        }));
    } catch (e) {
      if (v === version.current) {
        setFindPerson(null);
        setPageError(e.message);
      }
    } finally {
      if (v === version.current) setFeedBusy(false);
    }
  }
  useEffect(() => {
    if (!sentinel.current || tab !== 'community' || feedBusy || pageError || !feed.hasMore) return;
    const o = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) more();
      },
      { rootMargin: '300px' },
    );
    o.observe(sentinel.current);
    return () => o.disconnect();
  }, [tab, feedBusy, pageError, feed.hasMore, feed.nextOffset]);
  useEffect(() => {
    if (!findPerson || tab !== 'community' || feedBusy || feed.requestKey !== params) return;
    const card = document.getElementById('person-' + findPerson);
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setFindPerson(null);
    } else if (feed.hasMore && !feedError && !pageError) more();
    else {
      setFindPerson(null);
      if (!feedError) notify('Este perfil ya no está disponible.');
    }
  }, [findPerson, tab, feedBusy, feed, params, feedError, pageError]);
  useLayoutEffect(() => {
    if (user && !wizard)
      window.scrollTo({ top: tab === 'community' ? scroll.current : 0, behavior: 'instant' });
  }, [tab, user?.id, !!wizard]);
  function navigate(next) {
    if (tab === 'community') scroll.current = window.scrollY;
    if (next !== 'community') setFindPerson(null);
    setTab(next);
  }
  async function write(p) {
    if (busy) return;
    setBusy(true);
    try {
      const c = await api('/conversations', { method: 'POST', body: { targetId: p.id } });
      await refresh();
      setActive(c.id);
      setModal(null);
      chatOrigin.current = 'community';
      navigate('chat');
    } catch (e) {
      notify(e.message, true);
    } finally {
      setBusy(false);
    }
  }
  async function saveWizard(data) {
    setBusy(true);
    try {
      if (wizard.type === 'edit') {
        const next = await api('/me', {
          method: 'PUT',
          body: {
            ...user,
            ...data,
            values: user.values || [],
            interests: user.interests || [],
            intention: user.intention || 'Conocer personas',
            prompt: user.prompt || 'Mi primera cita ideal sería…',
            answer: user.answer || '',
            photo: undefined,
          },
        });
        setUser(next);
        setWizard(null);
        setReload((v) => v + 1);
        notify('Perfil guardado. Ya tiene tu toque.');
      } else {
        const result = await api(
          wizard.type === 'google' ? '/auth/google/complete' : '/auth/register',
          {
            method: 'POST',
            timeoutMs: 35000,
            body: {
              ...wizard.credentials,
              ...data,
              verificationFlow: true,
              appearance: theme,
              language: getLanguage(),
              referralCode: referralCodeFrom(data.referralCode) || undefined,
              ...(wizard.ticket ? { ticket: wizard.ticket } : {}),
            },
          },
        );
        if (result.emailVerificationRequired) {
          registrationDrafts.clear().catch(() => {});
          setWizard(null);
          setVerificationRequired({ email: result.user.email });
        } else {
          await signedIn(result);
          notify('Bienvenido a la comunidad.');
        }
      }
    } finally {
      setBusy(false);
    }
  }
  async function logout(allDevices = false) {
    stopAds().catch(() => {});
    try {
      await logoutSession(allDevices === true);
    } catch (error) {
      notify(error.message, true);
      return;
    }
    await forgetPush().catch(() => {});
    setUser(null);
    setConversations([]);
    setFeed({ profiles: [], online: [], hasMore: false });
    setActive(null);
    setWizard(null);
    setProfileView(null);
    setService(null);
    setSettingsOpen(false);
  }
  async function exportData() {
    try {
      const r = await api('/me/export');
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(r, null, 2)], { type: 'application/json' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = 'onlyfachos-mis-datos.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      notify(e.message, true);
    }
  }
  const safety = (p) => setModal({ type: 'safety', profile: p });
  if (ready && !initError && verificationLink)
    return (
      <div className="recovery-shell">
        <header className="recovery-header">
          <Wordmark />
          <LanguagePicker />
          <button className="icon-button" aria-label={t('Cambiar tema')} onClick={toggleTheme}>
            {theme === 'dark' ? <Sun /> : <Moon />}
          </button>
        </header>
        <EmailVerificationReturn
          status={verificationLink.status}
          onRetry={() => setVerificationLink((current) => ({ ...current, status: null }))}
          onBack={() => {
            history.replaceState({}, '', pwaMode ? '/ios/' : '/');
            setVerificationLink(null);
            setLoginRequested(true);
          }}
        />
      </div>
    );
  if (ready && !initError && recovery)
    return (
      <div className="recovery-shell">
        <header className="recovery-header">
          <Wordmark />
          <LanguagePicker />
          <button className="icon-button" aria-label={t('Cambiar tema')} onClick={toggleTheme}>
            {theme === 'dark' ? <Sun /> : <Moon />}
          </button>
        </header>
        <PasswordRecovery
          key={recovery.token ?? 'request'}
          token={recovery.token}
          onReset={() => setUser(null)}
          onBack={() => {
            history.replaceState({}, '', pwaMode ? '/ios/' : '/');
            setRecovery(null);
            setLoginRequested(true);
          }}
        />
      </div>
    );
  if (!ready || initError)
    return (
      <div className="boot" data-boot-phase={bootPhase}>
        <Wordmark />
        {initError ? (
          <>
            <p>{initError}</p>
            <Button onClick={() => location.reload()}>{t('Volver a intentar')}</Button>
          </>
        ) : (
          <>
            <LoaderCircle className="spin" />
            <p>{t('Preparando buenas conversaciones…')}</p>
            <small>
              {t(
                {
                  session: 'Restaurando el acceso guardado…',
                  options: 'Conectando con OnlyFachos…',
                  account: 'Comprobando tu sesión…',
                  'google-storage': 'Comprobando el registro pendiente…',
                  'google-pending': 'Recuperando el registro…',
                }[bootPhase],
              )}
            </small>
          </>
        )}
      </div>
    );
  return (
    <div
      className={`app view-${tab} ${!user ? 'is-access' : ''} ${tab === 'chat' && active ? 'chat-open' : ''}`}
    >
      {!user && !wizard && demoOnly ? (
        <div className="boot">
          <Wordmark />
          <p>Terminaste la demo. Las conversaciones y los perfiles son ficticios.</p>
          <Button onClick={() => location.reload()}>Volver a explorar</Button>
          <a href="/">Volver a la portada</a>
        </div>
      ) : !user && verificationRequired ? (
        <div className="recovery-shell">
          <header className="recovery-header">
            <Wordmark />
            <LanguagePicker />
          </header>
          <EmailVerification
            email={verificationRequired.email}
            onBack={() => {
              setVerificationRequired(null);
              setLoginRequested(true);
            }}
          />
        </div>
      ) : !user && !wizard ? (
        <>
          <div className="access-language">
            <LanguagePicker />
          </div>
          <button
            className="theme-access icon-button"
            aria-label={t('Cambiar tema')}
            onClick={toggleTheme}
          >
            {theme === 'dark' ? <Sun /> : <Moon />}
          </button>
          <Access
            options={options}
            notify={notify}
            onLogin={signedIn}
            onRegister={(credentials) => setWizard({ type: 'create', credentials })}
            onVerificationRequired={(email) => setVerificationRequired({ email })}
            onLegal={setModal}
            initialLogin={loginRequested}
            onRecover={() => {
              history.pushState({}, '', '/recuperar-contrasena');
              setRecovery({});
            }}
          />
        </>
      ) : wizard ? (
        <div className="onboarding-shell">
          <div className="onboarding-brand">
            <Wordmark />
            <LanguagePicker />
          </div>
          <Onboarding
            key={wizard.type + ':' + (wizard.identity?.email || '')}
            user={wizard.type === 'edit' ? user : null}
            identity={wizard.identity}
            initialStep={wizard.step || 1}
            initialData={wizard.initialData}
            referralCode={pwaMode ? invitationCode : ''}
            registrationEmail={wizard.credentials?.email || ''}
            registrationProtection={!!options.registrationProtection?.enabled}
            reauthenticate={wizard.reauthenticate}
            rememberMe={wizard.rememberMe ?? true}
            onReauthenticate={() => googleLogin(wizard.rememberMe ?? true)}
            onSave={saveWizard}
            onCancel={async () => {
              if (wizard.type === 'google') {
                await api('/auth/google/pending', {
                  method: 'DELETE',
                  body: wizard.ticket ? { ticket: wizard.ticket } : {},
                }).catch(() => {});
                await registrationDrafts.clear().catch(() => {});
                await clearGoogleRegistration().catch(() => {});
              }
              setWizard(null);
            }}
            busy={busy}
          />
          <aside className="onboarding-aside">
            <span className="eyebrow">{t('TU PERFIL. TUS REGLAS.')}</span>
            <h2>
              {t('QUE TE CONOZCAN')}
              <br />
              {t('POR LO QUE')}
              <br />
              <mark>{t('PIENSAS.')}</mark>
            </h2>
            <p>
              {t('No solo por una foto. Comparte tus referentes, tus planes y lo que te hace tú.')}
            </p>
            <ShieldCheck />
            <p className="hint">
              {t('Tú eliges qué publicar. Política y religión son opcionales.')}
            </p>
          </aside>
        </div>
      ) : (
        <>
          <aside className="desktop-nav">
            <button onClick={() => navigate('community')} aria-label={t('OnlyFachos inicio')}>
              <Wordmark />
            </button>
            <p className="sidebar-tagline">
              {t('SIN SWIPES.')}
              <br />
              {t('CON ALGO QUE DECIR.')}
            </p>
            <nav aria-label={t('Navegación principal')}>
              {NAV.map(([id, Icon, label]) => (
                <button
                  key={id}
                  className={tab === id ? 'active' : ''}
                  onClick={() => navigate(id)}
                >
                  <Icon size={20} />
                  {t(label)}
                  {id === 'chat' && conversations.some((c) => c.unread) && (
                    <small>{conversations.reduce((n, c) => n + c.unread, 0)}</small>
                  )}
                </button>
              ))}
            </nav>
            <div className="sidebar-manifesto">
              <span>{t('01 / CONEXIONES CON IDEAS')}</span>
              <p>
                {t('MENOS DESLIZAR.')}
                <br />
                <mark>{t('MÁS HABLAR.')}</mark>
              </p>
            </div>
            <button className="sidebar-account" onClick={() => navigate('profile')}>
              <Photo profile={user} className="avatar" />
              <span>
                {user.name}
                <small>{user.demo ? t('Perfil demo · Beta 1') : t('Mi cuenta · Beta 1')}</small>
              </span>
            </button>
          </aside>
          <div className="app-workspace">
            <header className="community-header">
              <button
                className="brand-button"
                aria-label={t('Ir a la comunidad')}
                onClick={() => navigate('community')}
              >
                <Wordmark />
              </button>
              <div className="header-search">
                <Search size={16} />
                <input
                  aria-label={t('Buscar personas o ciudad')}
                  placeholder={t('Busca una persona o ciudad…')}
                  value={search}
                  maxLength={60}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    if (tab !== 'community') navigate('community');
                  }}
                />
              </div>
              <div className="header-actions">
                <button
                  className="icon-button theme-toggle"
                  aria-label={t('Cambiar tema')}
                  title={theme === 'dark' ? t('Modo claro') : t('Modo oscuro')}
                  onClick={toggleTheme}
                >
                  {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
                </button>
                <button
                  className="icon-button activity-button"
                  aria-label={t('Ver invitaciones y actividad')}
                  onClick={() => setModal('activity')}
                >
                  <Bell size={20} />
                  {conversations.some((c) => c.invitations.length) && <i />}
                </button>
              </div>
            </header>
            {user.demo && (
              <div className="demo-banner">
                <span>
                  {t('DEMO · Perfiles ficticios, fotos ilustrativas y respuestas simuladas.')}
                </span>
                <button onClick={() => setModal('create')}>
                  {t('Crear mi cuenta ')}
                  <ArrowRight size={12} />
                </button>
              </div>
            )}
            <main className={'page page-' + tab}>
              <AdverticaBanner
                visible={
                  isIosPwaPath() &&
                  !!user &&
                  !user.demo &&
                  tab === 'community' &&
                  !wizard &&
                  !modal &&
                  !profileView &&
                  !settingsOpen &&
                  !findPerson &&
                  !service &&
                  !recovery
                }
              />
              <div hidden={tab !== 'community'} className="community-layout">
                <div className="feed-column">
                  <ProfileCompletionNotice user={user} onComplete={() => navigate('profile')} />
                  <div className="mobile-search">
                    <Search size={17} />
                    <input
                      aria-label={t('Buscar en la comunidad')}
                      placeholder={t('Busca por streaming, autor, ciudad…')}
                      maxLength={60}
                      value={search}
                      onChange={(e) => {
                        setFindPerson(null);
                        setSearch(e.target.value);
                      }}
                    />
                  </div>
                  <div className="feed-toolbar">
                    <div className="feed-tabs" role="tablist" aria-label={t('Filtrar comunidad')}>
                      {MODES.map(([id, label]) => (
                        <button
                          key={id}
                          role="tab"
                          aria-selected={id === mode}
                          className={id === mode ? 'active' : ''}
                          onClick={() => {
                            setMode(id);
                            setFindPerson(null);
                            scroll.current = 0;
                            window.scrollTo({ top: 0 });
                          }}
                        >
                          {t(label)}
                          {id === 'online' && <i />}
                        </button>
                      ))}
                    </div>
                    <button
                      className="icon-button"
                      aria-label={t('Filtrar perfiles')}
                      onClick={() => setModal('filters')}
                    >
                      <SlidersHorizontal size={18} />
                    </button>
                  </div>
                  <section className="online-section" aria-label={t('Personas en línea')}>
                    <div className="online-title">
                      <i />
                      {t(' EN LÍNEA ')}
                      {user.demo ? t('EN LA DEMO') : t('AHORA')} <b>· {feed.online.length}</b>
                    </div>
                    <div className="online-people">
                      {feed.online.map((p) => (
                        <button
                          key={p.id}
                          onClick={() => {
                            setMode('all');
                            setSearch('');
                            setQuery('');
                            setFindPerson(p.id);
                          }}
                        >
                          <span>
                            <Photo profile={p} />
                            <i />
                          </span>
                          <small>{p.name}</small>
                        </button>
                      ))}
                      {!feed.online.length && (
                        <p className="hint">{t('Aparecerán aquí cuando estén activas.')}</p>
                      )}
                    </div>
                  </section>
                  {user.demo && (
                    <p className="mobile-demo-note">
                      {t('DEMO · Perfiles ficticios y respuestas simuladas.')}
                    </p>
                  )}
                  <div className="feed-caption">
                    <span>
                      {mode === 'near'
                        ? t('MISMA CIUDAD · ') + user.city
                        : mode === 'shared'
                          ? t('REFERENTES EN COMÚN')
                          : t('PERFILES CON ALGO QUE DECIR')}
                    </span>
                    <small>
                      {feed.total || 0}
                      {t(' perfiles')}
                    </small>
                  </div>
                  {feedError ? (
                    <div className="empty-state">
                      <h2>{t('No pudimos cargar el feed.')}</h2>
                      <p>{feedError}</p>
                      <Button onClick={() => setReload((v) => v + 1)}>
                        {t('VOLVER A INTENTAR')}
                      </Button>
                    </div>
                  ) : (
                    <>
                      <section
                        className="profile-feed"
                        aria-label={t('Perfiles de la comunidad')}
                        aria-busy={feedBusy}
                      >
                        {feed.profiles.map((p) => (
                          <ProfileCard
                            profile={p}
                            onWrite={write}
                            onOpen={openProfile}
                            onSafety={safety}
                            key={p.id}
                          />
                        ))}
                      </section>
                      {feedBusy && (
                        <div className="loading">
                          <LoaderCircle className="spin" />
                          {t(' Cargando perfiles…')}
                        </div>
                      )}
                      {!feedBusy && !feed.profiles.length && (
                        <div className="empty-state">
                          <Search size={28} />
                          <h2>{t('SE ACABARON LOS FACHOS POR HOY.')}</h2>
                          <p>
                            {t(
                              'Prueba otra ciudad, amplía tus filtros o sigue una buena conversación.',
                            )}
                          </p>
                          <button className="text-link" onClick={() => setModal('filters')}>
                            {t('Ajustar mis filtros')}
                          </button>
                          {conversations.length > 0 && (
                            <button className="text-link" onClick={() => navigate('chat')}>
                              {t('Volver a mis chats')}
                            </button>
                          )}
                          <Button
                            onClick={() => {
                              setSearch('');
                              setMode('all');
                              setFilters({ ...DEFAULT });
                            }}
                          >
                            {t('VER TODA LA COMUNIDAD')}
                          </Button>
                        </div>
                      )}
                      <div ref={sentinel} />
                      {pageError && (
                        <p className="form-error" role="alert">
                          {pageError}
                          {t('. Puedes reintentar sin perder los perfiles que ya cargaron.')}
                        </p>
                      )}
                      {feed.hasMore && (
                        <button className="load-more" disabled={feedBusy} onClick={more}>
                          {t('Cargar más perfiles')}
                        </button>
                      )}
                      {!feedBusy && !feed.hasMore && feed.profiles.length > 0 && (
                        <div className="feed-end">
                          <span>✳</span>
                          <strong>{t('ESTÁS AL DÍA.')}</strong>
                          <p>{t('Una buena conversación puede empezar más arriba.')}</p>
                          <button
                            className="text-link"
                            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                          >
                            {t('Volver al inicio ↑')}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
                <aside className="feed-aside">
                  <span className="label-strip">{t('ASÍ FUNCIONA')}</span>
                  <h1>
                    {t('PRIMERO EL HOLA.')}
                    <br />
                    <mark>{t('DESPUÉS LA CITA.')}</mark>
                  </h1>
                  <ol>
                    {[
                      [
                        'Scrollea sin descartar.',
                        'Mira fotos, ideas y referentes. No hay que votar por cada perfil.',
                      ],
                      [
                        'Escribe cuando conectes.',
                        'El chat es directo. No necesitas un like ni un match previo.',
                      ],
                      [
                        'Que el plan sea de los dos.',
                        'Solo es una cita cuando la otra persona acepta tu invitación.',
                      ],
                    ].map(([title, text], i) => (
                      <li key={t(title)}>
                        <b>0{i + 1}</b>
                        <div>
                          <strong>{t(title)}</strong>
                          <p>{text}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                  <div className="aside-safety">
                    <ShieldCheck size={20} />
                    <p>
                      {t('Tu espacio, tus límites.')}
                      <br />
                      {t('Puedes bloquear y denunciar.')}
                    </p>
                  </div>
                  <div className="community-footnotes">
                    <button onClick={() => setModal('privacy')}>{t('Privacidad')}</button>
                    <button onClick={() => setModal('terms')}>{t('Términos')}</button>
                    <small>
                      {t('ONLYFACHOS © ')}
                      {new Date().getFullYear()}
                    </small>
                  </div>
                </aside>
              </div>
              {tab === 'chat' && (
                <Conversations
                  user={user}
                  conversations={conversations}
                  active={active}
                  setActive={(id) => {
                    chatOrigin.current = 'chat';
                    setActive(id);
                  }}
                  backToCommunity={chatOrigin.current === 'community'}
                  onBack={() => {
                    setActive(null);
                    if (chatOrigin.current === 'community') navigate('community');
                  }}
                  refresh={refresh}
                  notify={notify}
                  safety={safety}
                  onProfile={openProfile}
                  onDiscover={() => navigate('community')}
                />
              )}
              {tab === 'profile' &&
                (settingsOpen ? (
                  <BetaSettings
                    googleEnabled={options.googleEnabled}
                    user={user}
                    theme={theme}
                    setTheme={setTheme}
                    saveSettings={saveSettings}
                    onBack={() => setSettingsOpen(false)}
                    onLegal={setModal}
                    onDelete={() => setModal('delete')}
                    logout={logout}
                    exportData={exportData}
                    notify={notify}
                    onService={setService}
                    onAdPrivacy={async () => {
                      try {
                        if (!(await privacyAds()))
                          notify(
                            'Google no solicita opciones de privacidad en este dispositivo por ahora.',
                          );
                      } catch (e) {
                        notify(e.message, true);
                      }
                    }}
                  />
                ) : (
                  <BetaAccount
                    user={user}
                    onProfileSaved={(next) => {
                      setUser((current) => (current?.id === next.id ? next : current));
                      setReload((v) => v + 1);
                    }}
                    onEdit={(step) => setWizard({ type: 'edit', step })}
                    onPreview={() => openProfile(user)}
                    onSettings={() => setSettingsOpen(true)}
                    onAffiliate={
                      (Capacitor.isNativePlatform() || isIosPwaPath()) && !user.demo
                        ? () => setModal('affiliate')
                        : undefined
                    }
                    saveSettings={saveSettings}
                    onPro={() => setService('pro')}
                    notify={notify}
                  />
                ))}
            </main>
          </div>
          <nav className="bottom-nav" aria-label={t('Navegación móvil')}>
            {NAV.map(([id, Icon, label]) => (
              <button
                key={id}
                aria-current={tab === id ? 'page' : undefined}
                className={tab === id ? 'active' : ''}
                onClick={() => {
                  if (id === 'chat' && tab === 'chat') setActive(null);
                  if (id === 'chat') chatOrigin.current = 'chat';
                  navigate(id);
                }}
              >
                <span>
                  <Icon size={20} />
                  {id === 'chat' && conversations.some((c) => c.unread) && (
                    <small>{conversations.reduce((n, c) => n + c.unread, 0)}</small>
                  )}
                </span>
                {t(label)}
              </button>
            ))}
          </nav>
        </>
      )}
      {modal === 'affiliate' && user && <AffiliatePanel onClose={() => setModal(null)} />}
      {service && <BetaService kind={service} onClose={() => setService(null)} notify={notify} />}
      {profileView && (
        <ProfileDetail
          profile={profileView}
          me={user}
          onWrite={(p) => {
            setProfileView(null);
            if (p.id !== user.id) write(p);
          }}
          safety={(p) => {
            setProfileView(null);
            safety(p);
          }}
          onClose={() => setProfileView(null)}
        />
      )}
      {modal === 'filters' && (
        <Modal title={t('TU COMUNIDAD, A TU MANERA')} onClose={() => setModal(null)}>
          <BetaFilters
            filters={filters}
            onApply={(v) => {
              setFilters(v);
              setModal(null);
            }}
          />
        </Modal>
      )}
      {['privacy', 'terms', 'child-safety', 'account-deletion'].includes(modal) && (
        <Modal
          title={t(
            {
              privacy: 'TU PRIVACIDAD',
              terms: 'NORMAS DE COMUNIDAD',
              'child-safety': 'SEGURIDAD INFANTIL',
              'account-deletion': 'ELIMINAR CUENTA',
            }[modal],
          )}
          onClose={() => setModal(null)}
        >
          <Legal type={modal} />
        </Modal>
      )}
      {modal?.type === 'safety' && (
        <Modal title={t('TÚ PONES LOS LÍMITES')} onClose={() => setModal(null)}>
          <Safety
            profile={modal.profile}
            notify={notify}
            onDone={() => {
              setModal(null);
              setActive(null);
              refresh();
              setReload((v) => v + 1);
            }}
          />
        </Modal>
      )}
      {modal === 'create' && (
        <Modal title={t('TU PRÓXIMA CONVERSACIÓN')} onClose={() => setModal(null)}>
          {demoOnly ? (
            <>
              <p>{t('Esta demo usa perfiles y conversaciones ficticios.')}</p>
              <a className="button" href={GOOGLE_PLAY_LISTING}>
                {t('Descargar en Google Play')}
              </a>
              <a className="button" href="/">
                {t('Volver a la portada')}
              </a>
            </>
          ) : (
            <>
              <p>
                {t(
                  'Estás explorando la demo. Para conectar con personas reales, cierra esta sesión y crea tu propia cuenta.',
                )}
              </p>
              <Button
                onClick={async () => {
                  await logout();
                  setModal(null);
                }}
              >
                {t('CREAR MI CUENTA')}
              </Button>
            </>
          )}
        </Modal>
      )}
      {modal === 'activity' && (
        <Modal title={t('LO QUE ESTÁ PASANDO')} onClose={() => setModal(null)}>
          <div className="activity-list">
            {conversations
              .filter((c) => c.invitations.length || c.proposals?.length)
              .map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setActive(c.id);
                    setModal(null);
                    navigate('chat');
                  }}
                >
                  <Photo profile={c.profile} className="avatar" />
                  <span>
                    {c.profile.name}
                    <small>
                      {(c.proposals?.[0] || c.invitations[0]).status === 'accepted'
                        ? t('¡Tienen una cita!')
                        : (c.proposals?.[0] || c.invitations[0]).status === 'pending'
                          ? t('Invitación pendiente')
                          : t('Pueden seguir conversando')}
                    </small>
                  </span>
                  <ArrowRight size={18} />
                </button>
              ))}
            {!conversations.some((c) => c.invitations.length || c.proposals?.length) && (
              <div className="empty-state">
                <Coffee size={30} />
                <h3>{t('TODAVÍA NO HAY INVITACIONES.')}</h3>
                <p>{t('Cuando una conversación se convierta en un plan, lo verás aquí.')}</p>
              </div>
            )}
          </div>
        </Modal>
      )}
      {modal === 'delete' && (
        <Modal title={t('ELIMINAR MI CUENTA')} onClose={() => setModal(null)}>
          <p>
            {t(
              'Se eliminarán tu perfil, fotos, conversaciones e invitaciones de la base activa. Esta acción no se puede deshacer.',
            )}
          </p>
          <div className="form delete-confirmation">
            <label>
              {t('Escribe ELIMINAR para confirmar.')}
              <input
                value={deleteConfirmation}
                onChange={(e) => setDeleteConfirmation(e.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
              />
            </label>
          </div>
          <Button
            className="danger"
            disabled={
              busy || deleteConfirmation.trim().toLocaleUpperCase(language) !== t('ELIMINAR')
            }
            onClick={async () => {
              setBusy(true);
              try {
                await api('/me', { method: 'DELETE' });
                await setToken('').catch(() => {});
                stopAds().catch(() => {});
                setUser(null);
                setModal(null);
                setConversations([]);
                setFeed({ profiles: [], online: [], hasMore: false });
                setActive(null);
                notify('Tu cuenta y sus datos se eliminaron.');
              } catch (e) {
                notify(e.message, true);
              } finally {
                setBusy(false);
              }
            }}
          >
            {t('SÍ, ELIMINAR MI CUENTA')}
          </Button>
        </Modal>
      )}
      {toast && (
        <div
          className={`toast ${toast.error ? 'error' : ''}`}
          role={toast.error ? 'alert' : 'status'}
        >
          {toast.error ? <X size={18} /> : <Check size={18} />}
          <span>{toast.message}</span>
          <button aria-label={t('Cerrar aviso')} onClick={() => setToast(null)}>
            <X size={15} />
          </button>
        </div>
      )}
    </div>
  );
}
