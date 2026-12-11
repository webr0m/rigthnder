import { t, getLanguage } from './locale.mjs';
import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  MapPin,
  Shield,
  Share2,
  LoaderCircle,
} from 'lucide-react';
import { Button, Modal } from './Shared';
import {
  formatPlanDate,
  localDateValue,
  localPlanDate,
  plannerDays,
  initialPlanFields,
  dateCalendarEvent,
} from './plan-date.mjs';
import './dates.css';

const HOURS = ['10:00', '11:00', '12:30', '16:00', '17:30'];
export function DatePlanner({ detail, onClose, run, initialPlan }) {
  const [initial] = useState(() => initialPlanFields(detail, initialPlan));
  const [step, setStep] = useState(1),
    [day, setDay] = useState(initial.day),
    [hour, setHour] = useState(initial.hour),
    [place, setPlace] = useState(initial.place),
    [customTime, setCustomTime] = useState(!HOURS.includes(initial.hour)),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const inFlight = useRef(false);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const confirmed = detail.proposals?.find((p) => p.status === 'accepted');
  const pending = detail.proposals?.find((p) => p.status === 'pending');
  const invitation = detail.invitations?.find((p) => p.status === 'accepted');
  const days = plannerDays();
  function chooseDay(value) {
    setDay(value);
    setError('');
    if ((localPlanDate(value, hour)?.getTime() || 0) <= Date.now()) {
      const available = HOURS.find(
        (candidate) => (localPlanDate(value, candidate)?.getTime() || 0) > Date.now(),
      );
      setHour(available || '');
      setCustomTime(!available);
    }
  }
  async function submit(event) {
    event.preventDefault();
    if (inFlight.current || pending) return;
    setError('');
    const date = localPlanDate(day, hour);
    if (!date || date.getTime() <= Date.now()) {
      setError('Elige una fecha y hora futuras.');
      return;
    }
    if (step === 1) {
      setStep(2);
      return;
    }
    if (place.trim().length < 3) {
      setError('Escribe el nombre, dirección y ciudad del lugar de encuentro.');
      return;
    }
    inFlight.current = true;
    setBusy(true);
    try {
      await run('/conversations/' + detail.id + '/proposals', 'POST', {
        day: date.toISOString(),
        place: place.trim(),
        timezone: zone,
      });
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  return (
    <Modal
      title={t('CITA CON ') + detail.profile.name.toUpperCase()}
      className="date-planner date-flow"
      onClose={busy ? () => {} : onClose}
    >
      {pending ? (
        <div className="date-pending-overview">
          <Calendar size={30} />
          <h1>{t('HAY UNA PROPUESTA PENDIENTE')}</h1>
          <p>{formatPlanDate(pending.day, getLanguage())}</p>
          <p>{pending.place}</p>
          <p className="hint">
            {t('Vuelve al chat para responderla o retirar tu propuesta antes de enviar otra.')}
          </p>
          <Button onClick={onClose}>{t('VOLVER AL CHAT')}</Button>
        </div>
      ) : (
        <form className="form" onSubmit={submit}>
          <div className="planner-progress" aria-label={t('Paso ') + step + '/2'}>
            <button
              type="button"
              className="icon-button"
              aria-label={t('Volver')}
              disabled={busy}
              onClick={() => (step === 1 ? onClose() : setStep(1))}
            >
              <ArrowLeft size={20} />
            </button>
            <i className="done" />
            <i className={step === 2 ? 'done' : ''} />
            <small>{step}/2</small>
          </div>
          <span className="label-strip">{t(invitation?.plan || 'Un plan juntos')}</span>
          <h1>{t(step === 1 ? '¿QUÉ DÍA?' : '¿DÓNDE?')}</h1>
          {confirmed && (
            <div className="date-change-note" role="status">
              <b>{t('TU PLAN ACTUAL SE CONSERVA')}</b>
              <span>{t('El cambio solo se confirma cuando la otra persona lo acepta.')}</span>
            </div>
          )}
          <fieldset disabled={busy} className="date-planner-fields">
            {step === 1 ? (
              <>
                <p className="hint">
                  {t(
                    'Elige un día y una hora para proponer. La otra persona podrá aceptar o sugerir otro momento.',
                  )}
                </p>
                <div className="day-tiles" aria-label={t('Días disponibles para proponer')}>
                  {days.map((d) => (
                    <button
                      type="button"
                      key={localDateValue(d)}
                      aria-pressed={day === localDateValue(d)}
                      aria-label={d.toLocaleDateString(getLanguage(), {
                        weekday: 'long',
                        day: 'numeric',
                        month: 'long',
                      })}
                      className={day === localDateValue(d) ? 'selected' : ''}
                      onClick={() => chooseDay(localDateValue(d))}
                    >
                      <small>{d.toLocaleDateString(getLanguage(), { weekday: 'short' })}</small>
                      <b>{d.getDate()}</b>
                    </button>
                  ))}
                </div>
                <details
                  className="date-custom-day"
                  open={!days.some((d) => localDateValue(d) === day)}
                >
                  <summary>{t('Otra fecha')}</summary>
                  <label>
                    {t('Fecha de la cita')}
                    <input
                      type="date"
                      required
                      min={localDateValue(new Date())}
                      value={day}
                      onChange={(e) => chooseDay(e.target.value)}
                    />
                  </label>
                </details>
                <h4>{t('¿A QUÉ HORA?')}</h4>
                <div className="time-tiles">
                  {HOURS.map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={!customTime && hour === value}
                      className={!customTime && hour === value ? 'selected' : ''}
                      disabled={(localPlanDate(day, value)?.getTime() || 0) <= Date.now()}
                      onClick={() => {
                        setHour(value);
                        setCustomTime(false);
                        setError('');
                      }}
                    >
                      {value}
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={customTime}
                    className={customTime ? 'selected' : ''}
                    onClick={() => setCustomTime(true)}
                  >
                    {t('Otra hora')}
                  </button>
                </div>
                {customTime && (
                  <label>
                    {t('Hora personalizada')}
                    <input
                      required
                      type="time"
                      value={hour}
                      onChange={(e) => setHour(e.target.value)}
                    />
                  </label>
                )}
                <small className="hint">
                  {t('Horario de ')}
                  {zone}
                </small>
                <div className="beta-panel safety-note">
                  <Shield size={20} />
                  <span>
                    {t('Para una primera cita, recomendamos de día y en un lugar público.')}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div className="proposal-summary">
                  <Calendar size={19} />
                  <span>{formatPlanDate(day + 'T' + hour, getLanguage())}</span>
                  <small>{zone}</small>
                </div>
                <p className="hint">
                  {t(
                    'Acuerden un lugar público. Incluye nombre, dirección y ciudad para que no haya dudas.',
                  )}
                </p>
                <label>
                  {t('Lugar de encuentro')}
                  <input
                    required
                    minLength={3}
                    maxLength={160}
                    autoComplete="off"
                    value={place}
                    onChange={(e) => setPlace(e.target.value)}
                    placeholder={t('Café, dirección y ciudad')}
                  />
                </label>
                <a
                  className="button secondary date-map-search"
                  href={
                    'https://www.google.com/maps/search/?api=1&query=' +
                    encodeURIComponent(place.trim() || 'cafeterías en ' + detail.profile.city)
                  }
                  target="_blank"
                  rel="noreferrer"
                >
                  <MapPin size={18} />
                  {t('Buscar en el mapa')}
                </a>
                <div className="date-review">
                  <small>{t('TU PROPUESTA')}</small>
                  <b>{formatPlanDate(day + 'T' + hour, getLanguage())}</b>
                  <span>{place.trim() || t('Escribe el lugar de encuentro')}</span>
                </div>
              </>
            )}
          </fieldset>
          {error && (
            <p className="form-error" role="alert">
              {t(error)}
            </p>
          )}
          <div className="date-planner-footer">
            <Button disabled={busy}>
              {busy ? (
                <>
                  <LoaderCircle className="spin" size={18} />
                  {t('Enviando…')}
                </>
              ) : step === 1 ? (
                <>
                  {t('ELEGIR LUGAR')}
                  <ArrowRight size={18} />
                </>
              ) : (
                t('ENVIAR PROPUESTA')
              )}
            </Button>
            <small className="hint">
              {t('La cita queda confirmada cuando la otra persona acepta día y lugar.')}
            </small>
          </div>
        </form>
      )}
    </Modal>
  );
}
function calendar(plan) {
  const text = dateCalendarEvent(plan, Date.now(), t('Cita · OnlyFachos'));
  const url = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' })),
    a = document.createElement('a');
  a.href = url;
  a.download = 'mi-cita.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function ConfirmedPlan({ plan, peer, onChange, notify }) {
  async function share() {
    const text =
      t('Mi plan: ') +
      formatPlanDate(plan.day, getLanguage()) +
      ' · ' +
      plan.place +
      '. ' +
      t('Cita con ') +
      peer.name +
      '.';
    try {
      if (navigator.share) await navigator.share({ title: t('Mi plan de cita'), text });
      else {
        await navigator.clipboard.writeText(text);
        notify('Plan copiado. Tú eliges con quién compartirlo.');
      }
    } catch (e) {
      if (e.name !== 'AbortError') notify('No pudimos compartir el plan.', true);
    }
  }
  return (
    <section className="confirmed-plan date-flow-confirmed" aria-label={t('Cita confirmada')}>
      <b>{t('CITA CONFIRMADA')}</b>
      <p>{formatPlanDate(plan.day, getLanguage())}</p>
      <span className="date-confirmed-place">{plan.place}</span>
      <div>
        <button onClick={() => calendar(plan)}>
          <Calendar size={14} />
          {t('Calendario')}
        </button>
        <a
          href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(plan.place)}
          target="_blank"
          rel="noreferrer"
        >
          <MapPin size={14} />
          {t('Cómo llegar')}
        </a>
        <button onClick={onChange}>{t('Cambiar')}</button>
        <button onClick={share}>
          <Share2 size={14} />
          {t('Compartir plan')}
        </button>
      </div>
      <small>
        {t('Horario mostrado en tu zona · ')}
        {Intl.DateTimeFormat().resolvedOptions().timeZone}
      </small>
    </section>
  );
}
