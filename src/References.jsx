import React, { useEffect, useRef, useState } from 'react';
import { Star, Shield, LockKeyhole, LoaderCircle } from 'lucide-react';
import { api } from './api';
import { Button, Modal, Photo } from './Shared';
import { t, getLanguage } from './locale.mjs';
import {
  REFERENCE_QUALITIES,
  REFERENCE_RULES,
  referenceQuality,
} from '../server/reference-rules.mjs';
import './references.css';

export function ReferenceEntry({ state, onClick }) {
  return (
    <button
      className="reference-entry"
      disabled={!state?.eligible || state.submitted}
      onClick={onClick}
    >
      {state?.eligible ? <Star size={22} /> : <LockKeyhole size={22} />}
      <span>
        <b>{t(state?.submitted ? 'Ya le dejaste una referencia' : 'Dejar referencia')}</b>
        <small>
          {state?.submitted
            ? t('Una por persona. Puedes retirarla desde Mi perfil.')
            : state?.eligible
              ? t('Desbloqueada: ya hablaron harto.')
              : t(
                  'Se necesitan 101 mensajes, 3 días distintos y al menos 30 mensajes de cada persona.',
                )}
        </small>
        {state && !state.submitted && !state.eligible && (
          <small>
            {t('Faltan: ')}
            {state.missing.messages}
            {t(' mensajes · ')}
            {state.missing.days}
            {t(' días · ')}
            {state.missing.each}
            {t(' para que ambos lleguen al mínimo individual.')}
          </small>
        )}
      </span>
    </button>
  );
}
export function ReferenceComposer({ detail, onClose, onSaved, onReport }) {
  const [qualities, setQualities] = useState([]),
    [text, setText] = useState(''),
    [anonymous, setAnonymous] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const inFlight = useRef(false),
    p = detail.profile,
    state = detail.reference;
  async function submit(e) {
    e.preventDefault();
    if (inFlight.current) return;
    setError('');
    if (!qualities.length) {
      setError('Elige entre una y tres cualidades.');
      return;
    }
    inFlight.current = true;
    setBusy(true);
    try {
      await api('/conversations/' + detail.id + '/references', {
        method: 'POST',
        body: { qualities, text, anonymous },
      });
      onSaved();
    } catch (e) {
      setError(e.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return (
    <Modal
      title={t('REFERENCIA')}
      className="references-modal reference-composer"
      onClose={busy ? () => {} : onClose}
    >
      <form className="form" onSubmit={submit}>
        <header className="reference-intro">
          <Photo profile={p} className="reference-photo" />
          <h1>
            {t('HABLARON HARTO CON ')}
            {p.name.toUpperCase()}
          </h1>
          <mark>{t('¿LE DEJAS UNA REFERENCIA?')}</mark>
          <p>
            {t(
              'Comparte cómo fue conversar. La app no añade información sobre citas, invitaciones ni rechazos.',
            )}
          </p>
        </header>
        <div className="reference-unlocked">
          <Star size={20} />
          <span>
            {state?.messages}
            {t(' mensajes en ')}
            {state?.days}
            {t(
              ' días distintos. Solo cuentan mensajes de conversación, fotos y audio; se excluyen stickers y mensajes de solo emojis.',
            )}
          </span>
        </div>
        <fieldset disabled={busy || state?.submitted || !state?.eligible}>
          <legend>
            {p.name}
            {t(' ES… (elige hasta 3)')}
          </legend>
          <div className="reference-qualities">
            {REFERENCE_QUALITIES.map((q) => (
              <button
                type="button"
                key={q.code}
                aria-pressed={qualities.includes(q.code)}
                disabled={!qualities.includes(q.code) && qualities.length >= 3}
                onClick={() => {
                  setError('');
                  setQualities((v) =>
                    v.includes(q.code) ? v.filter((c) => c !== q.code) : [...v, q.code],
                  );
                }}
              >
                {t(referenceQuality(q.code, p.gender))}
              </button>
            ))}
          </div>
          <label>
            {t('Una frase (opcional)')}
            <textarea
              value={text}
              maxLength={REFERENCE_RULES.text}
              rows={3}
              onChange={(e) => setText(e.target.value)}
              placeholder={t('Cuenta algo positivo de la conversación, sin datos personales.')}
            />
            <small>
              {text.length}/{REFERENCE_RULES.text}
            </small>
          </label>
          <p className="hint">
            {t(
              'Las cualidades se publican al instante. La frase solo será visible después de revisión.',
            )}
          </p>
          <div
            className="reference-signature"
            role="group"
            aria-label={t('Firma de la referencia')}
          >
            <button type="button" aria-pressed={!anonymous} onClick={() => setAnonymous(false)}>
              {t('Con mi nombre')}
            </button>
            <button type="button" aria-pressed={anonymous} onClick={() => setAnonymous(true)}>
              {t('Anónima')}
            </button>
          </div>
          <p className="hint">
            {t(
              anonymous
                ? 'No mostraremos tu nombre. Evita detalles que permitan reconocerte en la frase. El equipo de moderación puede revisar la autoría.'
                : 'Tu nombre se mostrará junto a la referencia.',
            )}
          </p>
        </fieldset>
        <p className="hint">
          {t(
            'Solo referencias positivas. Una vez enviada no se puede editar; puedes retirarla desde Mi perfil.',
          )}
        </p>
        <button
          type="button"
          className="text-link reference-report"
          disabled={busy}
          onClick={onReport}
        >
          <Shield size={15} />
          {t('Si algo estuvo mal, usa Reportar: eso no se publica.')}
        </button>
        {error && (
          <p className="form-error" role="alert">
            {t(error)}
          </p>
        )}
        <footer className="reference-footer">
          <Button disabled={busy || state?.submitted || !state?.eligible}>
            {busy ? <LoaderCircle size={18} className="spin" /> : <Star size={18} />}{' '}
            {t('DEJAR REFERENCIA')}
          </Button>
          <button type="button" className="text-link" disabled={busy} onClick={onClose}>
            {t('Ahora no')}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
function Qualities({ qualities, gender }) {
  return (
    <div className="reference-tags">
      {qualities.map((code) => (
        <span key={code}>{t(referenceQuality(code, gender))}</span>
      ))}
    </div>
  );
}
function ReferenceCard({ item, gender, children }) {
  return (
    <article className="reference-card">
      <header>
        <span className="reference-initial" aria-hidden="true">
          {item.author?.name?.slice(0, 1) || <UserSymbol />}
        </span>
        <div>
          <b>{item.anonymous ? t('Anónima') : item.author?.name}</b>
          <small>
            {t('Basada en conversación · ')}
            {new Date(item.createdAt).toLocaleDateString(getLanguage(), {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })}
          </small>
        </div>
      </header>
      {item.text && <blockquote>“{item.text}”</blockquote>}
      <Qualities qualities={item.qualities} gender={gender} />
      {children}
    </article>
  );
}
function UserSymbol() {
  return <Star size={17} />;
}
function Summary({ data, gender, max = 3 }) {
  return (
    <div className="reference-summary">
      <strong>
        {data.total}
        <small>{t(' REFERENCIAS')}</small>
      </strong>
      {data.counts.slice(0, max).map((q) => (
        <div className="reference-bar" key={q.code}>
          <b>{t(referenceQuality(q.code, gender))}</b>
          <span
            className="reference-track"
            role="meter"
            aria-label={t(referenceQuality(q.code, gender))}
            aria-valuemin={0}
            aria-valuemax={data.total}
            aria-valuenow={q.count}
          >
            <i style={{ width: (q.count / data.total) * 100 + '%' }} />
          </span>
          <span>{q.count}</span>
        </div>
      ))}
    </div>
  );
}

export function ProfileReferences({ profile, onOpen }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let alive = true;
    setData(null);
    api('/people/' + profile.id + '/references')
      .then((d) => {
        if (alive) setData(d);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [profile.id]);
  if (!data?.total) return null;
  return (
    <section className="profile-references">
      <h2>{t('REFERENCIAS')}</h2>
      <Summary data={data} gender={profile.gender} max={2} />
      {data.references[0] && <ReferenceCard item={data.references[0]} gender={profile.gender} />}
      <button className="text-link" onClick={onOpen}>
        {t('Ver todas las referencias')} ({data.total})
      </button>
    </section>
  );
}
export function ReferencesList({ profile, onClose }) {
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const flight = useRef(false);
  async function load(more = false) {
    if (flight.current) return;
    flight.current = true;
    setBusy(true);
    setError('');
    try {
      const d = await api(
        '/people/' + profile.id + '/references?offset=' + (more ? data.references.length : 0),
      );
      setData((v) => (more ? { ...d, references: [...v.references, ...d.references] } : d));
    } catch (e) {
      setError(e.message);
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  return (
    <Modal title={t('REFERENCIAS')} className="references-modal" onClose={onClose}>
      <header className="references-person">
        <Photo profile={profile} className="reference-photo" />
        <div>
          <h1>{profile.name}</h1>
          <p>{t('Lo que dicen quienes ya conversaron con esta persona.')}</p>
        </div>
      </header>
      {data && (
        <>
          <Summary data={data} gender={profile.gender} />
          {data.references.map((item) => (
            <ReferenceCard key={item.id} item={item} gender={profile.gender} />
          ))}
          {data.references.length < data.total && (
            <Button disabled={busy} onClick={() => load(true)}>
              {t('Ver más')}
            </Button>
          )}
          {!data.total && <p>{t('Todavía no hay referencias visibles.')}</p>}
        </>
      )}
      {busy && <p role="status">{t('Cargando…')}</p>}
      {error && (
        <p role="alert">
          {t(error)}{' '}
          <button className="text-link" onClick={() => load(!!data)}>
            {t('Reintentar')}
          </button>
        </p>
      )}
      <p className="hint">
        {t(
          'La persona puede ocultar referencias de su perfil, pero no editarlas. Son opiniones de usuarios, no una verificación de identidad.',
        )}
      </p>
    </Modal>
  );
}
const textStatus = {
  pending: 'Frase pendiente de revisión',
  approved: 'Frase aprobada',
  rejected: 'Frase no aprobada',
  none: 'Sin frase',
};
export function ManageReferences({ user, onClose }) {
  const [data, setData] = useState(null),
    [tab, setTab] = useState('received'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [removing, setRemoving] = useState(null);
  const flight = useRef(false);
  async function load() {
    setError('');
    try {
      setData(await api('/me/references'));
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function act(item) {
    if (flight.current) return;
    flight.current = true;
    setBusy(true);
    setError('');
    try {
      await api('/me/references/' + item.id + (tab === 'received' ? '/visibility' : ''), {
        method: tab === 'received' ? 'PUT' : 'DELETE',
        ...(tab === 'received' ? { body: { hidden: !item.hidden } } : {}),
      });
      setRemoving(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      flight.current = false;
      setBusy(false);
    }
  }
  return (
    <Modal
      title={t('MIS REFERENCIAS')}
      className="references-modal reference-manager"
      onClose={busy ? () => {} : onClose}
    >
      <p className="hint">
        {t('Recibidas: oculta o vuelve a mostrar. Escritas: retira una referencia sin editarla.')}
      </p>
      <div className="reference-signature" role="group" aria-label={t('Tipo de referencias')}>
        {['received', 'authored'].map((key) => (
          <button
            key={key}
            disabled={busy}
            aria-pressed={tab === key}
            onClick={() => {
              setTab(key);
              setRemoving(null);
            }}
          >
            {t(key === 'received' ? 'Recibidas' : 'Escritas')}
          </button>
        ))}
      </div>
      {!data && !error && <p role="status">{t('Cargando…')}</p>}
      {data?.[tab].map((item) =>
        tab === 'received' ? (
          <ReferenceCard key={item.id} item={item} gender={user.gender}>
            <p className="hint">
              {t(
                item.hidden
                  ? 'Oculta: no aparece ni cuenta en tu perfil.'
                  : 'Visible en tu perfil.',
              )}
            </p>
            <button className="button secondary" disabled={busy} onClick={() => act(item)}>
              {t(item.hidden ? 'Volver a mostrar' : 'Ocultar del perfil')}
            </button>
          </ReferenceCard>
        ) : (
          <article key={item.id} className="reference-card">
            <h3>
              {t('Para ')}
              {item.target.name}
            </h3>
            <p className="hint">
              {t(item.anonymous ? 'Anónima' : 'Con mi nombre')} · {t(textStatus[item.textStatus])}
            </p>
            {item.text && <blockquote>“{item.text}”</blockquote>}
            <Qualities qualities={item.qualities} gender={item.target.gender} />
            {removing === item.id ? (
              <div className="reference-removal">
                <p>
                  {t('La referencia dejará de verse. No podrás escribir otra para esta persona.')}
                </p>
                <button className="button danger" disabled={busy} onClick={() => act(item)}>
                  {t('Confirmar retirada')}
                </button>
                <button className="text-link" disabled={busy} onClick={() => setRemoving(null)}>
                  {t('Cancelar')}
                </button>
              </div>
            ) : (
              <button className="text-link" disabled={busy} onClick={() => setRemoving(item.id)}>
                {t('Retirar referencia')}
              </button>
            )}
          </article>
        ),
      )}
      {data && !data[tab].length && <p>{t('Todavía no tienes referencias en esta sección.')}</p>}
      {error && (
        <p role="alert">
          {t(error)}{' '}
          <button className="text-link" disabled={busy} onClick={load}>
            {t('Reintentar')}
          </button>
        </p>
      )}
    </Modal>
  );
}
