import React from 'react';
import { CircleAlert, ArrowRight } from 'lucide-react';
import { profileCompletion } from './profile-completion.mjs';
import { t } from './locale.mjs';

export default function ProfileCompletionNotice({ user, onComplete }) {
  const { percent, next } = profileCompletion(user);
  if (user.demo || !next) return null;
  return (
    <aside className="profile-completion-notice" aria-label={t('Completa los pasos pendientes')}>
      <div className="completion-notice-heading">
        <CircleAlert size={23} aria-hidden="true" />
        <strong>{t('Tu perfil está incompleto')}</strong>
        <b>{percent}%</b>
      </div>
      <p>
        {t(
          'Completar los pasos pendientes ayuda a que te conozcan mejor y puede aumentar tus posibilidades de hacer match.',
        )}
      </p>
      <progress aria-label={t('Perfil completado')} value={percent} max="100" />
      <button type="button" className="button" onClick={onComplete}>
        {t('COMPLETAR MI PERFIL')}
        <ArrowRight size={17} aria-hidden="true" />
      </button>
      <small>{t('Los datos siguen siendo opcionales. Comparte solo lo que quieras.')}</small>
    </aside>
  );
}
