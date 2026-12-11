import React, { useEffect, useRef, useState } from 'react';
import { api } from './api';
import { t } from './locale.mjs';
import { captchaMessage } from './registration-captcha.mjs';

export default function RegistrationCaptcha({ email, onChange, resetKey }) {
  const [challenge, setChallenge] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [verified, setVerified] = useState(false);
  const frame = useRef(null);
  const changed = useRef(onChange);
  changed.current = onChange;
  useEffect(() => {
    let alive = true;
    const controller = new AbortController();
    setChallenge(null);
    setError('');
    setVerified(false);
    changed.current(null);
    api('/auth/registration-challenge', {
      method: 'POST',
      body: { email },
      signal: controller.signal,
    })
      .then((data) => {
        if (!alive) return;
        if (!data.enabled)
          throw Error(t('La protección del registro no está disponible. Inténtalo más tarde.'));
        const url = new URL(data.widgetUrl);
        if (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname))
          throw Error(t('No pudimos cargar la verificación de seguridad.'));
        setChallenge(data);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
      controller.abort();
    };
  }, [email, resetKey, retry]);
  useEffect(() => {
    if (!challenge) return;
    const timer = setTimeout(
      () => setRetry((value) => value + 1),
      Math.max(1000, challenge.expiresAt - Date.now()),
    );
    const receive = (event) => {
      const proof = captchaMessage(event, frame.current?.contentWindow, challenge);
      if (proof === undefined) return;
      setVerified(!!proof);
      setError(proof ? '' : 'La verificación venció o no pudo completarse. Reinténtala.');
      changed.current(proof);
    };
    window.addEventListener('message', receive);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('message', receive);
    };
  }, [challenge]);
  let source;
  if (challenge) {
    source = new URL(challenge.widgetUrl);
    source.searchParams.set('ticket', challenge.ticket);
    source.searchParams.set('parent', location.origin);
  }
  return (
    <section className="registration-captcha" aria-label={t('Verificación de seguridad')}>
      <b>{t('Verificación de seguridad')}</b>
      <small>{t('Usamos Cloudflare Turnstile para reducir los registros automatizados.')}</small>
      {source && (
        <iframe
          ref={frame}
          src={source.toString()}
          title={t('Verificación Cloudflare Turnstile')}
          sandbox="allow-scripts allow-same-origin"
          referrerPolicy="no-referrer"
        />
      )}
      {!challenge && !error && <p role="status">{t('Preparando la verificación…')}</p>}
      {verified && <p role="status">{t('Verificación completada.')}</p>}
      {error && (
        <p className="form-error" role="alert">
          {t(error)}
        </p>
      )}
      <button type="button" className="text-link" onClick={() => setRetry((value) => value + 1)}>
        {t('Reintentar verificación')}
      </button>
    </section>
  );
}
