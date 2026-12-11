import React, { useEffect, useState } from 'react';
import { api } from './api';
import { t, setLanguage } from './locale.mjs';
import { isEmailVerificationPath } from './app-routes.mjs';
import PasswordRecovery from './PasswordRecovery';
import LanguagePicker from './LanguagePicker';
import { GOOGLE_PLAY_LISTING } from './play-links.mjs';

export default function WebAccountActions() {
  const [fragment] = useState(() => new URLSearchParams(location.hash.slice(1)));
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const verification = isEmailVerificationPath(location.pathname);
  useEffect(() => {
    if (fragment.get('lang')) setLanguage(fragment.get('lang'));
    if (!verification) return;
    let current = true;
    setError('');
    api('/auth/verify-email', { method: 'POST', body: { token: fragment.get('token') || '' } })
      .then(() => {
        if (current) setResult(t('Correo confirmado. Ya puedes iniciar sesión en la app.'));
      })
      .catch((e) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [attempt]);
  return (
    <main className="recovery-shell">
      <header className="recovery-header">
        <a href="/">OnlyFachos</a>
        <LanguagePicker />
      </header>
      {verification ? (
        <section className="recovery-panel">
          <h1>{t('Confirma tu correo')}</h1>
          <p role={error ? 'alert' : 'status'}>{error || result || t('Confirmando tu correo…')}</p>
          {error && (
            <button className="button" onClick={() => setAttempt((n) => n + 1)}>
              {t('Reintentar')}
            </button>
          )}
          <a className="button" href={GOOGLE_PLAY_LISTING}>
            {t('Abrir Google Play')}
          </a>
        </section>
      ) : (
        <PasswordRecovery
          token={fragment.get('token') ?? undefined}
          onBack={() => location.assign('/')}
        />
      )}
    </main>
  );
}
