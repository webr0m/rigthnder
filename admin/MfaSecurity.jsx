import React, { useEffect, useState } from 'react';
import { adminApi } from './api.mjs';

export default function MfaSecurity({ onSessionChange }) {
  const [status, setStatus] = useState(null);
  const [setup, setSetup] = useState(null);
  const [codes, setCodes] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    adminApi('/mfa/status')
      .then((data) => {
        if (alive) setStatus(data);
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    if (!setup) return;
    const timer = setTimeout(
      () => {
        setSetup(null);
        setNotice('La preparación caducó. Empieza de nuevo.');
      },
      Math.max(0, setup.expiresAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [setup]);
  async function submit(event) {
    event.preventDefault();
    const action = event.nativeEvent.submitter?.value || (setup ? 'enable' : 'setup');
    if (
      action === 'disable' &&
      !window.confirm(
        '¿Desactivar el segundo factor? La cuenta volverá a depender solo de la contraseña.',
      )
    )
      return;
    setBusy(true);
    setError('');
    setNotice('');
    const form = event.currentTarget;
    const body = Object.fromEntries(new FormData(form));
    if (action === 'setup') delete body.code;
    try {
      const response = await adminApi('/mfa/' + action, { method: 'POST', body });
      form.reset();
      if (action === 'setup') {
        setSetup(response);
      } else {
        setSetup(null);
        setCodes(response.recoveryCodes || []);
        if (response.session) onSessionChange(response.session);
        setStatus(await adminApi('/mfa/status'));
        setNotice(
          action === 'disable'
            ? 'Segundo factor desactivado. Las sesiones anteriores se revocaron.'
            : action === 'enable'
              ? 'Segundo factor activado. Guarda los códigos de recuperación ahora.'
              : 'Códigos renovados. Los anteriores ya no funcionan.',
        );
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel narrow">
      <h2>Segundo factor · app autenticadora</h2>
      <p>
        Compatible con aplicaciones TOTP. No se envían claves a un generador QR ni a proveedores
        externos.
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {!status ? (
        <p>Cargando estado de seguridad…</p>
      ) : (
        <>
          <p>
            <strong>
              {status.enabled
                ? 'Activado'
                : 'No activado: el acceso aún depende solo de la contraseña.'}
            </strong>
          </p>
          {!status.available && (
            <p className="notice">
              El operador debe preparar ADMIN_MFA_KEY_FILE fuera del proyecto antes de activar o
              gestionar 2FA. Si ya estaba activo, la ausencia de la clave no permite iniciar sesión
              solo con contraseña.
            </p>
          )}
          {status.enabled && (
            <p>Códigos de recuperación disponibles: {status.recoveryCodesRemaining}.</p>
          )}
          {setup && (
            <div className="mfa-secret">
              <h3>Añade esta cuenta en tu autenticador</h3>
              <p>
                Selecciona entrada manual, nombre OnlyFachos, clave de tipo temporal, 6 dígitos y
                periodo de 30 segundos.
              </p>
              <p>Clave manual — no la compartas:</p>
              <code>{setup.secret}</code>
              <p>
                Caduca a las {new Date(setup.expiresAt).toLocaleTimeString('es')}. Confirmar
                requiere un código de la app y tu contraseña de nuevo. Prepararla no activa 2FA.
              </p>
            </div>
          )}
          {status.available && (
            <form onSubmit={submit} autoComplete="off">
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
              {(setup || status.enabled) && (
                <label>
                  {setup
                    ? 'Código de 6 dígitos del autenticador'
                    : 'Código nuevo del autenticador o de recuperación'}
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
                {status.enabled ? (
                  <>
                    <button name="action" value="recovery" disabled={busy}>
                      Renovar códigos de recuperación
                    </button>
                    <button className="danger" name="action" value="disable" disabled={busy}>
                      Desactivar 2FA
                    </button>
                  </>
                ) : (
                  <button
                    className="primary"
                    name="action"
                    value={setup ? 'enable' : 'setup'}
                    disabled={busy}
                  >
                    {setup ? 'Confirmar y activar 2FA' : 'Preparar segundo factor'}
                  </button>
                )}
                {setup && (
                  <button type="button" disabled={busy} onClick={() => setSetup(null)}>
                    Ocultar clave
                  </button>
                )}
              </div>
            </form>
          )}
          <p className="muted">
            Cada código TOTP solo puede usarse una vez. Espera el siguiente para otra operación
            sensible. Activar, desactivar o renovar códigos revoca las demás sesiones y renueva
            esta.
          </p>
        </>
      )}
      {codes.length > 0 && (
        <div className="mfa-secret">
          <h3>Guarda estos códigos antes de salir</h3>
          <p>
            Se muestran solo ahora. Cada uno sustituye al autenticador una única vez. Guárdalos en
            un gestor seguro, separados del dispositivo; no los envíes por chat. En el servidor solo
            quedan hashes.
          </p>
          <ul>
            {codes.map((code) => (
              <li key={code}>
                <code>{code}</code>
              </li>
            ))}
          </ul>
          <button onClick={() => setCodes([])}>Ya los guardé · ocultar códigos</button>
        </div>
      )}
    </section>
  );
}
