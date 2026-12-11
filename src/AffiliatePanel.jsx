import React, { useEffect, useState } from 'react';
import { Copy, Link2 } from 'lucide-react';
import { api, API_URL } from './api';
import { Button, Modal } from './Shared';
import { t } from './locale.mjs';

export default function AffiliatePanel({ onClose }) {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState('');
  const [activating, setActivating] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [copyStatus, setCopyStatus] = useState('');
  const link =
    dashboard?.code &&
    new URL('/r/' + dashboard.code, API_URL || 'https://onlyfachos.webrom.cc').href;

  useEffect(() => {
    let current = true;
    api('/me/affiliate')
      .then((data) => {
        if (current) setDashboard(data);
      })
      .catch((e) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [attempt]);

  async function activate() {
    setActivating(true);
    setError('');
    try {
      setDashboard(await api('/me/affiliate', { method: 'POST' }));
    } catch (e) {
      setError(e.message);
    } finally {
      setActivating(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopyStatus(t('Enlace copiado.'));
    } catch {
      setCopyStatus(t('Selecciona el enlace para copiarlo.'));
    }
  }

  return (
    <Modal title="Programa de afiliados" onClose={onClose}>
      <div className="form">
        <p>
          {t(
            'Comparte tu enlace para invitar a OnlyFachos y consulta cuántas personas se registran.',
          )}
        </p>
        <section className="beta-panel affiliate-benefits">
          <h3>{t('Tu principal beneficio será una versión sin anuncios')}</h3>
          <p>
            {t(
              'También podrás obtener funciones premium que anunciaremos en su momento. Pronto compartiremos las condiciones para acceder a estos beneficios.',
            )}
          </p>
        </section>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {!dashboard &&
          (error ? (
            <Button
              onClick={() => {
                setError('');
                setAttempt((n) => n + 1);
              }}
            >
              {t('Reintentar')}
            </Button>
          ) : (
            <p className="hint" role="status">
              {t('Cargando afiliados…')}
            </p>
          ))}
        {dashboard && !link && (
          <Button disabled={activating} onClick={activate}>
            <Link2 size={18} />
            {t('Activar mi enlace')}
          </Button>
        )}
        {link && (
          <>
            <label>
              {t('Tu enlace de afiliado')}
              <input readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
            </label>
            <Button className="secondary" onClick={copy}>
              <Copy size={18} />
              {t('Copiar enlace')}
            </Button>
            <div className="affiliate-stats beta-stats">
              <div>
                <b>{dashboard.registrations}</b>
                <small>{t('Registros por invitación')}</small>
              </div>
              <div>
                <b>{dashboard.confirmed}</b>
                <small>{t('Cuentas confirmadas')}</small>
              </div>
            </div>
          </>
        )}
        <p className="hint">
          {t(
            'Tu invitado debe introducir tu código o enlace al crear su cuenta en la app. La confirmación se completa por correo o Google.',
          )}
        </p>
        {copyStatus && (
          <p className="hint" role="status">
            {copyStatus}
          </p>
        )}
      </div>
    </Modal>
  );
}
