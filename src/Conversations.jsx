import { t, getLanguage, translateCommon } from './locale.mjs';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Archive,
  ArchiveRestore,
  Calendar,
  Check,
  Coffee,
  ImagePlus,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Mic,
  MoreHorizontal,
  Send,
  Smile,
  Square,
  X,
  UserRound,
  Shield,
  Zap,
} from 'lucide-react';
import { api } from './api';
import { Button, Modal, Photo } from './Shared';
import { Chips, compressPhoto } from './Onboarding';
import { DatePlanner, ConfirmedPlan } from './DatePlanner';
import { ReferenceEntry, ReferenceComposer, ReferencesList } from './References';
import { formatPlanDate, dateEntryMode } from './plan-date.mjs';
import { sendChatAttachment, acquireChatMicrophone } from './chat-media.mjs';
import { filterChats, chatFilterCounts, confirmedChatPlan } from './chat-list.mjs';
import './chats.css';
const PLANS = ['Un café', 'Una cena', 'Un asado', 'Un paseo', 'Sorpréndeme'];
const STICKERS = [
  'BASADO',
  'TOCA PASTO',
  'GIGACHAD',
  'COPIUM',
  'NPC',
  'DEBATE ME',
  'OK',
  '¿CITA YA?',
];
const time = (t) =>
  new Date(t).toLocaleTimeString(getLanguage(), { hour: '2-digit', minute: '2-digit' });
function listTime(timestamp) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (timestamp >= today.getTime()) return time(timestamp);
  if (timestamp >= yesterday.getTime()) return t('Ayer');
  return new Date(timestamp).toLocaleDateString(getLanguage(), { day: 'numeric', month: 'short' });
}
function preview(chat, userId) {
  const last = chat.lastMessage;
  if (!last) return t('Di hola. Lo demás se conversa.');
  const text =
    last.kind === 'audio'
      ? t('Audio')
      : last.kind === 'image'
        ? t('Foto')
        : last.kind === 'sticker'
          ? t('Sticker') + ' · ' + last.text
          : last.text;
  return (last.senderId === userId ? t('Tú: ') : '') + text;
}
const readData = (blob) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });

function DateDialog({ mode, invitationId, proposalId, detail, user, onClose, onCoordinate, run }) {
  const [plan, setPlan] = useState('Un café'),
    [day, setDay] = useState(
      detail.invitations.find(
        (d) => d.status === 'accepted' && (!invitationId || d.id === invitationId),
      )?.day || '',
    ),
    [place, setPlace] = useState(
      detail.invitations.find(
        (d) => d.status === 'accepted' && (!invitationId || d.id === invitationId),
      )?.place || '',
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const pendingInvitation =
    mode === 'invite' ? detail.invitations.find((d) => d.status === 'pending') : null;
  const accepted = proposalId
    ? detail.proposals?.find((p) => p.status === 'accepted' && p.id === proposalId)
    : detail.invitations.find(
        (d) => d.status === 'accepted' && (!invitationId || d.id === invitationId),
      );
  const fixedPlan = !!proposalId || !!(accepted?.day && accepted?.place);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'edit') await run('/invitations/' + accepted.id, 'PATCH', { day, place });
      else
        await run(
          '/conversations/' + detail.id + (mode === 'signal' ? '/signal' : '/invitations'),
          'POST',
          { plan },
        );
      onClose();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={
        mode === 'celebrate'
          ? t('MATCH · LOS DOS DIJERON QUE SÍ')
          : mode === 'edit'
            ? t('COORDINEN EL PLAN')
            : t('ALERTA BASADA')
      }
      className={'date-dialog date-flow-dialog ' + (mode === 'celebrate' ? 'celebrate' : '')}
      onClose={busy ? () => {} : onClose}
    >
      {mode === 'celebrate' ? (
        <>
          <h1>{fixedPlan ? t('¡CITA CONFIRMADA!') : t('¡QUIEREN VERSE!')}</h1>
          <div className="couple">
            <Photo profile={user} />
            <Photo profile={detail.profile} />
          </div>
          <strong>
            {user.name}
            {t(' y ')}
            {detail.profile.name}
          </strong>
          <div className="date-plan">
            <small>{t('EL PLAN')}</small>
            <b>
              {t(
                accepted?.plan ||
                  detail.invitations.find((p) => p.status === 'accepted')?.plan ||
                  'Un plan juntos',
              )}
            </b>
            <p>
              {accepted?.day ? formatPlanDate(accepted.day, getLanguage()) : t('Día por elegir')} ·{' '}
              {accepted?.place || t('Lugar por elegir')}
            </p>
          </div>
          <p>
            {t(
              fixedPlan
                ? 'Ahora no lleguen tarde.'
                : 'El siguiente paso es acordar día, hora y lugar.',
            )}
          </p>
          <Button onClick={fixedPlan ? onClose : onCoordinate}>
            {t(fixedPlan ? 'COORDINAR EN EL CHAT' : 'ELEGIR DÍA Y LUGAR')}
          </Button>
        </>
      ) : pendingInvitation ? (
        <div className="date-pending-overview">
          <Coffee size={32} />
          <h1>{t('HAY UNA INVITACIÓN PENDIENTE')}</h1>
          <p>{t(pendingInvitation.plan)}</p>
          <p className="hint">
            {t('La invitación se responde en el chat. Todavía falta acordar día y lugar.')}
          </p>
          <Button onClick={onClose}>{t('VOLVER AL CHAT')}</Button>
        </div>
      ) : (
        <form onSubmit={submit} className="form">
          {mode === 'edit' ? (
            <>
              <label>
                {t('Día y hora')}
                <input type="datetime-local" value={day} onChange={(e) => setDay(e.target.value)} />
              </label>
              <label>
                {t('Lugar')}
                <input
                  value={place}
                  maxLength={120}
                  placeholder={t('Un lugar público que les acomode')}
                  onChange={(e) => setPlace(e.target.value)}
                />
              </label>
              <p className="hint">
                {t('Ambos verán estos detalles en el chat. Confirmen juntos cualquier cambio.')}
              </p>
            </>
          ) : (
            <>
              <div className="date-prompt">
                <div className="couple">
                  <Photo profile={user} />
                  <Photo profile={detail.profile} />
                </div>
                <h2>
                  {detail.streak >= 3 ? (
                    <>
                      {t('LLEVAN ')}
                      {detail.streak}
                      {t(' DÍAS')}
                      <br />
                      {t('HABLANDO CON ')}
                      {detail.profile.name.toUpperCase()}
                    </>
                  ) : (
                    t('UNA BUENA CONVERSACIÓN MERECE UN BUEN PLAN.')
                  )}
                </h2>
                <h2>
                  <mark>{mode === 'signal' ? t('¿LE DAS LUZ VERDE?') : t('INVITA A SALIR')}</mark>
                </h2>
                {mode === 'signal' ? (
                  <p>
                    {t(
                      'Le mandaremos una señal discreta de que te gustaría recibir una invitación. No compartiremos disponibilidad que no hayas indicado.',
                    )}
                  </p>
                ) : (
                  <div className="date-stats">
                    <span>
                      <b>{detail.messageCount}</b>
                      {t('MENSAJES')}
                    </span>
                    <span>
                      <b>{detail.common.length}</b>
                      {t('EN COMÚN')}
                    </span>
                    <span>
                      <b>{detail.basedCount || 0}</b>
                      {t('BASADOS')}
                    </span>
                  </div>
                )}
              </div>
              {mode === 'signal' && (
                <div className="signal-preview">
                  <Zap size={22} />
                  <p>
                    <b>
                      {t('Lo que verá ')}
                      {detail.profile.name}
                    </b>
                    <br />
                    {user.name}
                    {t(' tiene ganas de compartir un plan contigo.')}
                  </p>
                </div>
              )}
              <Chips
                label={
                  mode === 'signal' ? t('SI TE INVITA, PREFERIRÍAS…') : t('¿A QUÉ LE INVITAS?')
                }
                choices={PLANS}
                value={plan}
                onChange={(value) => {
                  if (!busy) setPlan(value);
                }}
              />
              <p className="hint">
                {mode === 'signal'
                  ? t('La señal no acepta una cita por ti. Ambos deben confirmar la invitación.')
                  : t(
                      'Si acepta, es una cita. Si rechaza, el chat sigue abierto y nadie más lo ve.',
                    )}
              </p>
            </>
          )}
          {error && (
            <p className="form-error" role="alert">
              {t(error)}
            </p>
          )}
          <Button disabled={busy || (!plan && mode !== 'edit')}>
            {busy ? (
              <LoaderCircle className="spin" />
            ) : mode === 'edit' ? (
              t('GUARDAR EL PLAN')
            ) : mode === 'signal' ? (
              t('SÍ, QUE ME INVITE')
            ) : (
              t('ENVIAR INVITACIÓN')
            )}
          </Button>
          <button type="button" disabled={busy} className="secondary button" onClick={onClose}>
            {mode === 'edit' ? t('Cancelar') : t('Todavía no')}
          </button>
        </form>
      )}
    </Modal>
  );
}

export default function Conversations({
  user,
  conversations,
  active,
  setActive,
  onBack,
  backToCommunity,
  refresh,
  notify,
  safety,
  onProfile,
  onDiscover,
}) {
  const [detail, setDetail] = useState(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(''),
    [text, setText] = useState(''),
    [sending, setSending] = useState(false),
    [stickers, setStickers] = useState(false),
    [dialog, setDialogState] = useState(null),
    [recording, setRecording] = useState(false),
    [listMode, setListMode] = useState('all'),
    [chatSearch, setChatSearch] = useState('');
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const request = detail?.request;
  const chatAccepted = !!detail && (!request || request.status === 'accepted');
  const canSendText = !!detail && (request?.canSendText ?? true);
  const canSendMedia = chatAccepted && (request?.canSendMedia ?? true);
  const layout = useRef(null);
  useLayoutEffect(() => {
    if (!layout.current) return;
    const resize = () => {
      if (!layout.current) return;
      const nav = document.querySelector('.bottom-nav');
      const bottom =
        nav && getComputedStyle(nav).display !== 'none' ? nav.getBoundingClientRect().height : 16;
      const height = window.visualViewport?.height || window.innerHeight;
      layout.current.style.setProperty(
        '--chat-available-height',
        Math.max(180, height - layout.current.getBoundingClientRect().top - bottom) + 'px',
      );
    };
    resize();
    window.addEventListener('resize', resize);
    window.visualViewport?.addEventListener('resize', resize);
    const observer = new ResizeObserver(resize);
    for (const element of document.querySelectorAll('.pwa-install,.community-header'))
      observer.observe(element);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
      window.visualViewport?.removeEventListener('resize', resize);
    };
  }, [active, !!conversations.length]);
  const end = useRef(),
    generation = useRef(0),
    loadRevision = useRef(0),
    appliedLoad = useRef(0),
    recorder = useRef(),
    stream = useRef(),
    recordTimer = useRef(),
    recordPending = useRef(false),
    dialogEpoch = useRef(0),
    activeRef = useRef(active);
  activeRef.current = active;
  function setDialog(value) {
    dialogEpoch.current++;
    setDialogState(value);
  }
  const renderedDialog = dialogEpoch.current;
  const closeDialog = () => {
    if (renderedDialog === dialogEpoch.current && active === activeRef.current) setDialog(null);
  };
  async function load(id = active) {
    if (!id) return;
    const started = generation.current,
      revision = ++loadRevision.current;
    const result = await api('/conversations/' + id);
    if (
      id === activeRef.current &&
      started === generation.current &&
      revision > appliedLoad.current
    ) {
      appliedLoad.current = revision;
      setDetail(result);
      setError('');
      const through = Math.max(
        0,
        ...result.messages.filter((m) => m.senderId !== user.id).map((m) => m.createdAt),
      );
      if (through && document.visibilityState === 'visible') {
        await api('/conversations/' + id + '/read', { method: 'POST', body: { through } });
        if (result.unread) await refresh();
      }
      return result;
    }
  }
  useEffect(() => {
    const v = ++generation.current;
    setDetail(null);
    setText('');
    setStickers(false);
    setOptionsOpen(false);
    setDialog(null);
    setError('');
    setRecording(false);
    if (!active) return;
    setLoading(true);
    const fetchDetail = () =>
      load(active)
        .catch((e) => {
          if (v === generation.current) setError(e.message);
        })
        .finally(() => {
          if (v === generation.current) setLoading(false);
        });
    fetchDetail();
    const t = setInterval(fetchDetail, 4000);
    return () => {
      generation.current++;
      clearInterval(t);
    };
  }, [active]);
  useEffect(() => {
    if (detail?.request?.status === 'pending' && detail.request.direction === 'incoming') {
      end.current?.parentElement?.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    end.current?.scrollIntoView({ block: 'nearest' });
  }, [detail?.messages.length, stickers]);
  useEffect(() => {
    if (dialog === 'invite' && detail && dateEntryMode(detail) === 'plan') setDialog('plan');
  }, [dialog, detail]);
  useEffect(
    () => () => {
      clearTimeout(recordTimer.current);
      recordPending.current = false;
      if (recorder.current?.state === 'recording') {
        recorder.current.onstop = null;
        recorder.current.stop();
      }
      stream.current?.getTracks().forEach((t) => t.stop());
    },
    [active],
  );
  async function send(kind = 'text', content = text) {
    if (!content.trim() || sending || !active) return;
    if (kind === 'text' ? !canSendText : !canSendMedia) return;
    const id = active;
    setSending(true);
    try {
      await api('/conversations/' + id + '/messages', {
        method: 'POST',
        body: { kind, text: content },
      });
      if (id === activeRef.current) {
        if (kind === 'text') setText('');
        setStickers(false);
        await load(id);
      }
      await refresh();
    } catch (e) {
      notify(e.message, true);
    } finally {
      setSending(false);
    }
  }
  async function run(path, method, body) {
    const r = await api(path, { method, body });
    await load();
    await refresh();
    return r;
  }
  async function respond(invite, accept, demo = false) {
    if (sending) return;
    setSending(true);
    const id = active,
      started = generation.current;
    try {
      await run('/invitations/' + invite.id + (demo ? '/demo-answer' : '/answer'), 'POST', {
        accept,
      });
      if (id !== activeRef.current || started !== generation.current) return;
      if (accept) setDialog({ mode: 'celebrate', invitationId: invite.id });
      else notify('Invitación cerrada. Pueden seguir conversando.');
    } catch (e) {
      notify(e.message, true);
    } finally {
      setSending(false);
    }
  }
  async function acceptProposal(proposal, demo = false) {
    if (sending) return;
    setSending(true);
    const id = active,
      started = generation.current;
    try {
      await run('/proposals/' + proposal.id + '/answer', 'POST', { accept: true, demo });
      if (id === activeRef.current && started === generation.current)
        setDialog({ mode: 'celebrate', proposalId: proposal.id });
    } catch (e) {
      notify(e.message, true);
    } finally {
      setSending(false);
    }
  }
  async function upload(e) {
    const input = e.target,
      file = input.files[0],
      id = active,
      started = generation.current;
    if (!file) return;
    try {
      await sendChatAttachment(
        () => compressPhoto(file),
        () => id === activeRef.current && started === generation.current,
        (content) => send('image', content),
      );
    } catch (e) {
      notify(e.message, true);
    }
    input.value = '';
  }
  async function record() {
    if (!canSendMedia) return;
    if (recording || recorder.current?.state === 'recording') {
      recorder.current?.stop();
      return;
    }
    if (recordPending.current) return;
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
      return notify('Este navegador no admite grabación de voz. Puedes seguir escribiendo.', true);
    const id = active,
      started = generation.current;
    const current = () => id === activeRef.current && started === generation.current;
    recordPending.current = true;
    let microphone;
    try {
      microphone = await acquireChatMicrophone(
        () => navigator.mediaDevices.getUserMedia({ audio: true }),
        current,
      );
      if (!microphone) return;
      stream.current = microphone;
      const type = ['audio/webm', 'audio/mp4', 'audio/ogg'].find((t) =>
        MediaRecorder.isTypeSupported(t),
      );
      if (!type) {
        microphone.getTracks().forEach((t) => t.stop());
        return notify('No hay un formato de audio compatible.', true);
      }
      const r = new MediaRecorder(microphone, { mimeType: type, audioBitsPerSecond: 64000 });
      recorder.current = r;
      const chunks = [];
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = async () => {
        clearTimeout(recordTimer.current);
        setRecording(false);
        microphone.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type });
        if (blob.size > 1_500_000) return notify('El audio es demasiado largo.', true);
        try {
          await sendChatAttachment(
            () => readData(blob),
            current,
            (content) => send('audio', content),
          );
        } catch {
          if (current()) notify('No pudimos grabar el audio.', true);
        }
      };
      r.start();
      setRecording(true);
      recordTimer.current = setTimeout(() => {
        if (r.state === 'recording') r.stop();
      }, 60000);
    } catch (e) {
      microphone?.getTracks().forEach((track) => track.stop());
      if (!current()) return;
      notify(
        e.name === 'NotAllowedError'
          ? 'No se concedió permiso al micrófono. Puedes escribir o enviar fotos.'
          : 'No pudimos grabar el audio.',
        true,
      );
    } finally {
      if (current()) recordPending.current = false;
    }
  }
  const peer = detail?.profile || conversations.find((c) => c.id === active)?.profile;
  function startDate() {
    if (!chatAccepted) return;
    setDialog(dateEntryMode(detail));
  }
  const counts = chatFilterCounts(conversations);
  const visibleChats = filterChats(conversations, listMode, chatSearch);
  async function archiveChat() {
    if (archiving || !detail) return;
    const id = active,
      started = generation.current;
    setArchiving(true);
    try {
      await api('/conversations/' + id + '/archive', {
        method: 'PUT',
        body: { archived: !detail.archived },
      });
      await refresh();
      if (id === activeRef.current && started === generation.current) {
        setOptionsOpen(false);
        setListMode('all');
        setActive(null);
        notify(
          detail.archived
            ? 'Chat devuelto a tu bandeja.'
            : 'Chat archivado. La otra persona no recibe un aviso.',
        );
      }
    } catch (e) {
      notify(e.message, true);
    } finally {
      setArchiving(false);
    }
  }
  async function answerRequest(accept) {
    if (sending || !request?.canRespond) return;
    const id = active;
    const started = generation.current;
    setSending(true);
    try {
      await api('/conversations/' + id + '/request', { method: 'POST', body: { accept } });
      if (id === activeRef.current && started === generation.current) {
        await load(id);
        notify(
          accept
            ? 'Solicitud aceptada. Ya pueden conversar.'
            : 'Solicitud cerrada. No podrá reenviarse.',
        );
      }
      await refresh();
    } catch (e) {
      notify(e.message, true);
    } finally {
      setSending(false);
    }
  }
  if (!conversations.length && !active)
    return (
      <div className="empty-state chat-empty">
        <MessageCircle size={36} />
        <h1>
          {t('EL HOLA')}
          <br />
          {t('LO PONES TÚ.')}
        </h1>
        <p>
          {t(
            'No necesitas un match para empezar. Encuentra un perfil en la comunidad y pulsa «Escribir».',
          )}
        </p>
        <Button onClick={onDiscover}>{t('EXPLORAR LA COMUNIDAD')}</Button>
      </div>
    );
  return (
    <div ref={layout} className={`chat-layout chats-refresh ${active ? 'has-active' : ''}`}>
      <aside className="chat-list">
        <div className="chat-list-title">
          <h1>
            {t('CHATS')}
            <span> {counts.all}</span>
          </h1>
        </div>
        <div className="chat-filters">
          <input
            aria-label={t('Buscar conversaciones')}
            placeholder={t('Buscar conversación…')}
            value={chatSearch}
            onChange={(e) => setChatSearch(e.target.value)}
          />
          <div className="segmented">
            {[
              ['all', 'Todos'],
              ['requests', 'Solicitudes'],
              ['unread', 'Sin leer'],
              ['dates', 'Citas'],
              ['archived', 'Archivados'],
            ].map(([id, label]) => (
              <button
                key={id}
                className={listMode === id ? 'selected' : ''}
                aria-pressed={listMode === id}
                onClick={() => setListMode(id)}
              >
                {t(label)}
                {counts[id] > 0 && <span className="chat-filter-count"> · {counts[id]}</span>}
              </button>
            ))}
          </div>
          <small className="hint">
            {t('Sin actividad en 14 días: pasan a Archivados. Un mensaje nuevo las recupera.')}
          </small>
        </div>
        <div className="chat-inbox-rows" aria-label={t('Conversaciones')}>
          {visibleChats.map((c) => (
            <button
              key={c.id}
              className={
                'chat-person ' + (active === c.id ? 'active' : '') + (c.unread ? ' is-unread' : '')
              }
              onClick={() => setActive(c.id)}
              aria-label={t('Abrir chat con ') + c.profile.name}
              aria-describedby={'preview-' + c.id + ' meta-' + c.id}
              aria-current={active === c.id ? 'true' : undefined}
            >
              <Photo profile={c.profile} className="avatar" />
              <span className="chat-person-copy">
                <strong>
                  {c.profile.name}
                  {c.invitations.some((d) => d.status === 'accepted') && <Coffee size={15} />}
                </strong>
                <p id={'preview-' + c.id}>{preview(c, user.id)}</p>
                {confirmedChatPlan(c) ? (
                  <small className="chat-plan-badge">
                    {t('CITA')} · {formatPlanDate(confirmedChatPlan(c).day, getLanguage())} ·{' '}
                    {confirmedChatPlan(c).place}
                  </small>
                ) : c.streak > 0 ? (
                  <small className="chat-streak-badge">
                    {t('RACHA · ')}
                    {c.streak}
                    {t(' DÍAS')}
                  </small>
                ) : (
                  <small>
                    {t(
                      c.request?.status === 'pending'
                        ? c.request.direction === 'incoming'
                          ? 'Solicitud recibida'
                          : c.request.introductionSent
                            ? 'Solicitud enviada'
                            : 'Presentación por enviar'
                        : c.request?.status === 'declined'
                          ? 'Solicitud cerrada'
                          : 'Conversación abierta',
                    )}
                  </small>
                )}
              </span>
              <span className="chat-person-meta" id={'meta-' + c.id}>
                {c.lastMessage && (
                  <time dateTime={new Date(c.lastMessage.createdAt).toISOString()}>
                    {listTime(c.lastMessage.createdAt)}
                  </time>
                )}
                {c.unread > 0 && (
                  <span className="unread-count" aria-label={c.unread + t(' mensajes sin leer')}>
                    {c.unread}
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>
        {!visibleChats.length && (
          <div className="chat-filter-empty" role="status">
            <MessageCircle size={24} />
            <p>
              {t(
                chatSearch
                  ? 'No hay conversaciones con ese nombre.'
                  : listMode === 'unread'
                    ? 'Estás al día. No tienes chats sin leer.'
                    : listMode === 'dates'
                      ? 'Tus citas confirmadas aparecerán aquí.'
                      : listMode === 'requests'
                        ? 'No tienes solicitudes pendientes.'
                        : listMode === 'archived'
                          ? 'No tienes chats archivados.'
                          : 'Tus conversaciones aparecerán aquí.',
              )}
            </p>
            <button
              className="text-link"
              onClick={() => {
                setChatSearch('');
                setListMode('all');
              }}
            >
              {t('Ver todos los chats')}
            </button>
          </div>
        )}
      </aside>
      <section className="chat-conversation">
        {!active ? (
          <div className="empty-state">
            <MessageCircle size={32} />
            <h2>{t('ELIGE UNA CONVERSACIÓN.')}</h2>
            <p>{t('Tu próximo plan puede empezar con un mensaje.')}</p>
          </div>
        ) : (
          <>
            <header className="chat-heading">
              <button
                className="icon-button chat-back"
                aria-label={backToCommunity ? t('Volver al feed') : t('Volver a conversaciones')}
                onClick={onBack}
              >
                <ArrowLeft size={20} />
              </button>
              <Photo profile={peer} className="avatar" />
              <div>
                <h2>{peer?.name || t('Conversación')}</h2>
                <small>
                  {detail?.streak > 0
                    ? t('RACHA · ') + detail.streak + t(' DÍAS')
                    : user.demo
                      ? t('CHAT SIMULADO')
                      : t('SIN MATCH PREVIO')}
                </small>
              </div>
              <button
                className="icon-button"
                aria-label={t('Más opciones del chat')}
                onClick={() => setOptionsOpen(true)}
                disabled={!peer}
              >
                <MoreHorizontal size={22} />
              </button>
            </header>
            {chatAccepted && (
              <section className="chat-date-actions" aria-label={t('Citas recíprocas')}>
                <p>
                  {t(
                    'Tú también puedes dar el primer paso. La cita se confirma cuando ambos aceptan.',
                  )}
                </p>
                <div>
                  <Button disabled={!detail} onClick={startDate}>
                    <Coffee size={17} />
                    {t('Invitar a salir')}
                  </Button>
                  <Button
                    className="secondary"
                    disabled={!detail}
                    onClick={() => setDialog('signal')}
                  >
                    <Zap size={17} />
                    {t('Dar luz verde')}
                  </Button>
                </div>
              </section>
            )}
            {!!detail?.common.length && (
              <div className="chat-common">
                <strong>{t('EN COMÚN')}</strong>
                {detail.common.slice(0, 4).map((v) => (
                  <span key={v}>{translateCommon(v)}</span>
                ))}
              </div>
            )}
            {detail?.proposals?.find((p) => p.status === 'accepted') && (
              <ConfirmedPlan
                plan={detail.proposals.find((p) => p.status === 'accepted')}
                peer={peer}
                notify={notify}
                onChange={() => setDialog('plan')}
              />
            )}
            <div className="chat-messages" aria-live="polite">
              {loading ? (
                <div className="loading">
                  <LoaderCircle className="spin" />
                </div>
              ) : error ? (
                <div className="empty-state">
                  <p>{t(error)}</p>
                  <Button
                    onClick={() => {
                      setError('');
                      load().catch((e) => setError(e.message));
                    }}
                  >
                    {t('REINTENTAR')}
                  </Button>
                </div>
              ) : (
                detail && (
                  <>
                    {request && request.status !== 'accepted' && (
                      <section className="chat-request" aria-label={t('Solicitud de conversación')}>
                        <h3>
                          {t(
                            request.status === 'declined'
                              ? 'Solicitud cerrada'
                              : request.direction === 'incoming'
                                ? '¿Quieres conversar?'
                                : 'Tu primer mensaje',
                          )}
                        </h3>
                        <p>
                          {t(
                            request.status === 'declined'
                              ? 'Esta solicitud no se aceptó. No se pueden enviar más mensajes.'
                              : request.direction === 'incoming'
                                ? 'Aceptar abre el chat y permite fotos, audio e invitaciones. Puedes rechazar, denunciar o bloquear.'
                                : request.introductionSent
                                  ? 'Presentación enviada. Espera la aceptación antes de enviar más mensajes.'
                                  : 'Envía una sola presentación de texto. Los archivos y las citas se habilitan cuando la otra persona acepte.',
                          )}
                        </p>
                        {request.canRespond && (
                          <div className="beta-actions">
                            <Button disabled={sending} onClick={() => answerRequest(true)}>
                              {t('Aceptar conversación')}
                            </Button>
                            <Button
                              className="secondary"
                              disabled={sending}
                              onClick={() => answerRequest(false)}
                            >
                              {t('Rechazar solicitud')}
                            </Button>
                          </div>
                        )}
                        {request.canRespond && (
                          <p className="hint">
                            {t(
                              'Si rechazas, la solicitud no podrá reenviarse. Rechazar no equivale a denunciar o bloquear.',
                            )}
                          </p>
                        )}
                        {request.status === 'pending' && request.direction === 'outgoing' && (
                          <p className="hint">
                            {t('Puedes enviar hasta 10 nuevas solicitudes en 24 horas.')}
                          </p>
                        )}
                        <button className="text-link" disabled={!peer} onClick={() => safety(peer)}>
                          {t('Reportar o bloquear')}
                        </button>
                      </section>
                    )}
                    <div className="conversation-note">
                      {user.demo
                        ? t('Perfiles ficticios · mensajes y respuestas simulados')
                        : t('Este chat es directo. Conversa con respeto y comparte a tu ritmo.')}
                    </div>
                    {detail.signal && (
                      <div className="signal-preview">
                        <Zap size={20} />
                        <p>
                          <strong>
                            {peer.name}
                            {t(' tiene ganas de compartir un plan contigo.')}
                          </strong>
                          <br />
                          {detail.signal.plan && 'Le gustaría: ' + detail.signal.plan + '. '}
                          {t('¿Te animas a invitar?')}
                        </p>
                        <button className="text-link" onClick={startDate}>
                          {t('Invitar')}
                        </button>
                      </div>
                    )}
                    {detail.messages.map((m, i) => {
                      const dateLabel = new Date(m.createdAt).toLocaleDateString(getLanguage(), {
                        day: 'numeric',
                        month: 'short',
                      });
                      const dayBefore = i
                        ? new Date(detail.messages[i - 1].createdAt).toDateString()
                        : null;
                      return (
                        <React.Fragment key={m.id}>
                          {(!i || dayBefore !== new Date(m.createdAt).toDateString()) && (
                            <div className="message-day">{dateLabel}</div>
                          )}
                          <div className={'message-wrap ' + (m.senderId === user.id ? 'own' : '')}>
                            <div className={'message ' + m.kind}>
                              {m.kind === 'image' ? (
                                <img
                                  src={m.text}
                                  alt={
                                    t('Foto compartida por ') +
                                    (m.senderId === user.id ? t('ti') : peer.name)
                                  }
                                />
                              ) : m.kind === 'audio' ? (
                                <audio
                                  controls
                                  preload="metadata"
                                  src={m.text}
                                  aria-label={t('Mensaje de voz')}
                                />
                              ) : m.kind === 'sticker' ? (
                                <span className="sticker-message">{m.text}</span>
                              ) : (
                                <p>{m.text}</p>
                              )}
                              <small>
                                {time(m.createdAt)} {m.senderId === user.id && <Check size={12} />}
                              </small>
                            </div>
                            <div className="reaction-row">
                              {['🔥', '❤️', '😂', 'BASADO'].map((r) => (
                                <button
                                  key={r}
                                  aria-label={t('Reaccionar ') + r + t(' al mensaje ') + (i + 1)}
                                  aria-pressed={m.reactions.some(
                                    (v) => v.userId === user.id && v.reaction === r,
                                  )}
                                  disabled={!chatAccepted}
                                  onClick={async () => {
                                    try {
                                      await run('/conversations/' + active + '/reactions', 'POST', {
                                        messageId: m.id,
                                        reaction: r,
                                      });
                                    } catch (e) {
                                      notify(e.message, true);
                                    }
                                  }}
                                >
                                  {r}
                                  {m.reactions.filter((v) => v.reaction === r).length || ''}
                                </button>
                              ))}
                            </div>
                          </div>
                        </React.Fragment>
                      );
                    })}
                    {detail.streak >= 3 &&
                      !detail.invitations.some(
                        (d) => d.status === 'pending' || d.status === 'accepted',
                      ) && (
                        <div className="date-nudge">
                          <span>{t('ALERTA BASADA')}</span>
                          <h3>
                            {detail.streak}
                            {t(' DÍAS HABLANDO.')}
                            <br />
                            {t('¿LO LLEVAN A UN CAFÉ?')}
                          </h3>
                          <div>
                            <button onClick={startDate}>
                              {t('Invitar a salir ')}
                              <Coffee size={14} />
                            </button>
                            <button onClick={() => setDialog('signal')}>
                              {t('Dar luz verde ')}
                              <Zap size={14} />
                            </button>
                          </div>
                        </div>
                      )}
                    {detail.proposals?.map((p) => (
                      <div className="proposal-card" key={p.id}>
                        <small>
                          {p.status === 'accepted'
                            ? t('LOS DOS DIJERON QUE SÍ')
                            : p.status === 'pending'
                              ? t('PROPUESTA DE CITA')
                              : p.status === 'superseded'
                                ? t('PLAN ANTERIOR')
                                : t('PROPUESTA CERRADA')}
                        </small>
                        <h3>{formatPlanDate(p.day, getLanguage())}</h3>
                        <p>{p.place}</p>
                        <small>
                          {t('Propuesto en ')}
                          {p.timezone}
                          {t(' · Se muestra en tu horario')}
                        </small>
                        {p.status === 'pending' && (
                          <>
                            <p>
                              {p.senderId === user.id
                                ? t('Esperando respuesta. La cita aún no está confirmada.')
                                : peer.name + t(' te propone este plan.')}
                            </p>
                            <div className="beta-actions">
                              {p.senderId !== user.id ? (
                                <>
                                  <Button disabled={sending} onClick={() => acceptProposal(p)}>
                                    {t('ACEPTAR')}
                                  </Button>
                                  <button
                                    className="button secondary"
                                    onClick={async () => {
                                      try {
                                        await run('/proposals/' + p.id + '/answer', 'POST', {
                                          accept: false,
                                        });
                                        setDialog({ mode: 'plan', initialPlan: p });
                                      } catch (e) {
                                        notify(e.message, true);
                                      }
                                    }}
                                  >
                                    {t('SUGERIR OTRO')}
                                  </button>
                                </>
                              ) : (
                                <button
                                  className="text-link"
                                  onClick={() =>
                                    run('/proposals/' + p.id, 'DELETE').catch((e) =>
                                      notify(e.message, true),
                                    )
                                  }
                                >
                                  {t('Retirar propuesta')}
                                </button>
                              )}
                            </div>
                            {p.senderId === user.id && user.demo && (
                              <button
                                className="text-link"
                                disabled={sending}
                                onClick={() => acceptProposal(p, true)}
                              >
                                {t('Simular aceptación · SOLO DEMO')}
                              </button>
                            )}
                          </>
                        )}
                        {p.status === 'accepted' && (
                          <button
                            className="text-link"
                            onClick={() => setDialog({ mode: 'celebrate', proposalId: p.id })}
                          >
                            {t('Ver nuestro match')} <HeartIcon />
                          </button>
                        )}
                      </div>
                    ))}
                    {detail.invitations.map((d) => (
                      <div className={'invitation-card status-' + d.status} key={d.id}>
                        <small>
                          {d.status === 'accepted'
                            ? t('MATCH · LOS DOS DIJERON QUE SÍ')
                            : d.status === 'declined'
                              ? t('LA CONVERSACIÓN SIGUE')
                              : t('INVITACIÓN A UNA CITA')}
                        </small>
                        <h3>
                          {d.status === 'accepted'
                            ? t('¡ES UNA CITA!')
                            : d.status === 'declined'
                              ? t('NO SE CONCRETÓ ESTA VEZ.')
                              : d.senderId === user.id
                                ? t('TU INVITACIÓN ESTÁ EN CAMINO.')
                                : peer.name.toUpperCase() + t(' TE INVITA A SALIR.')}
                        </h3>
                        <span className="plan-chip">{d.plan}</span>
                        {d.status === 'pending' ? (
                          d.senderId === user.id ? (
                            <>
                              <p>
                                {t('Esperando una respuesta. Todavía no hay una cita confirmada.')}
                              </p>
                              {user.demo && (
                                <div className="demo-controls">
                                  <span>{t('SIMULAR RESPUESTA · SOLO DEMO')}</span>
                                  <button disabled={sending} onClick={() => respond(d, true, true)}>
                                    {t('Simular aceptación')}
                                  </button>
                                  <button
                                    disabled={sending}
                                    onClick={() => respond(d, false, true)}
                                  >
                                    {t('Simular rechazo')}
                                  </button>
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="invitation-actions">
                              <Button disabled={sending} onClick={() => respond(d, true)}>
                                {t('SÍ, ME SUMO')}
                              </Button>
                              <button disabled={sending} onClick={() => respond(d, false)}>
                                {t('Esta vez no')}
                              </button>
                            </div>
                          )
                        ) : d.status === 'accepted' ? (
                          <>
                            <p>
                              {d.day ? formatPlanDate(d.day, getLanguage()) : t('Día por elegir')} ·{' '}
                              {d.place || t('Lugar por elegir')}
                            </p>
                            <div className="invitation-actions">
                              <button onClick={() => setDialog('plan')}>
                                <Calendar size={15} />
                                {d.day && d.place ? t('Cambiar') : t(' Elegir día y lugar')}
                              </button>
                              <button
                                onClick={() => setDialog({ mode: 'celebrate', invitationId: d.id })}
                              >
                                {t('Ver nuestra cita ')}
                                <HeartIcon />
                              </button>
                            </div>
                          </>
                        ) : (
                          <p>{t('No se cierra el chat. Pueden seguir conversando sin presión.')}</p>
                        )}
                      </div>
                    ))}
                    <div ref={end} />
                  </>
                )
              )}
            </div>
            {stickers && canSendMedia && (
              <section className="sticker-tray" aria-label={t('Stickers')}>
                <div>
                  <b>{t('Stickers')}</b>
                  <span>{t('GIFs · próximamente')}</span>
                  <small>{t('PRO · PRÓXIMAMENTE')}</small>
                  <button
                    className="icon-button"
                    aria-label={t('Cerrar stickers')}
                    onClick={() => setStickers(false)}
                  >
                    <X size={16} />
                  </button>
                </div>
                <div className="sticker-grid">
                  {STICKERS.map((s, i) => (
                    <button
                      key={s}
                      className={'sticker-style-' + i}
                      disabled={sending}
                      onClick={() => send('sticker', s)}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </section>
            )}
            <form
              className="message-form"
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <label className="icon-button media-input" title={t('Enviar foto')}>
                <ImagePlus size={20} />
                <input
                  aria-label={t('Enviar foto')}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={upload}
                  disabled={sending || !canSendMedia}
                />
              </label>
              <input
                value={text}
                disabled={recording || sending || !canSendText}
                onChange={(e) => setText(e.target.value)}
                maxLength={1000}
                aria-label={t('Escribe un mensaje')}
                placeholder={
                  recording
                    ? t('Grabando · máximo 60 segundos…')
                    : !canSendText
                      ? t('Espera la aceptación para conversar')
                      : request?.status === 'pending'
                        ? t('Escribe tu presentación…')
                        : t('Escribe algo basado…')
                }
              />
              <button
                type="button"
                className={stickers ? 'active' : ''}
                aria-label={t('Abrir stickers')}
                onClick={() => setStickers(!stickers)}
                disabled={sending || !canSendMedia}
              >
                <Smile size={21} />
              </button>
              {text.trim() ? (
                <button aria-label={t('Enviar mensaje')} disabled={sending || !canSendText}>
                  {sending ? <LoaderCircle className="spin" size={19} /> : <Send size={20} />}
                </button>
              ) : (
                <button
                  type="button"
                  aria-label={recording ? t('Detener y enviar audio') : t('Grabar mensaje de voz')}
                  className={recording ? 'recording' : ''}
                  disabled={sending || !canSendMedia}
                  onClick={record}
                >
                  {recording ? <Square size={18} /> : <Mic size={20} />}
                </button>
              )}
            </form>
          </>
        )}
      </section>
      {optionsOpen && peer && (
        <Modal
          title={t('Opciones del chat')}
          className="chat-options-modal"
          onClose={archiving ? () => {} : () => setOptionsOpen(false)}
        >
          <div className="chat-options-peer">
            <Photo profile={peer} className="avatar" />
            <div>
              <h2>{peer.name}</h2>
              <p>
                {detail?.messageCount || 0}
                {t(' mensajes')} · {detail?.streak || 0}
                {t(' días de racha')}
              </p>
            </div>
          </div>
          <div className="chat-options-actions">
            <ReferenceEntry
              state={detail?.reference}
              onClick={() => {
                setOptionsOpen(false);
                setDialog('reference');
              }}
            />
            <button
              disabled={archiving}
              onClick={() => {
                setOptionsOpen(false);
                onProfile(peer);
              }}
            >
              <UserRound size={19} />
              {t('Ver su perfil')}
            </button>
            <button
              disabled={!chatAccepted || archiving}
              onClick={() => {
                setOptionsOpen(false);
                startDate();
              }}
            >
              <Coffee size={19} />
              {t('Invitar a salir')}
            </button>
            <button
              disabled={!chatAccepted || archiving}
              onClick={() => {
                setOptionsOpen(false);
                setDialog('signal');
              }}
            >
              <Zap size={19} />
              {t('Dar luz verde')}
            </button>
            <button
              disabled={!detail || archiving || request?.status === 'declined'}
              onClick={archiveChat}
            >
              {archiving ? (
                <LoaderCircle className="spin" size={19} />
              ) : detail?.archived ? (
                <ArchiveRestore size={19} />
              ) : (
                <Archive size={19} />
              )}
              {t(detail?.archived ? 'Desarchivar chat' : 'Archivar chat')}
            </button>
            <button
              className="chat-safety-option"
              disabled={archiving}
              onClick={() => {
                setOptionsOpen(false);
                safety(peer);
              }}
            >
              <Shield size={19} />
              {t('Reportar o bloquear')}
            </button>
          </div>
          <p className="hint">
            {t(
              'Archivar solo cambia tu bandeja. Un mensaje nuevo de la otra persona recupera el chat.',
            )}
          </p>
        </Modal>
      )}
      {(dialog === 'plan' || dialog?.mode === 'plan') && detail && (
        <DatePlanner
          detail={detail}
          initialPlan={dialog?.initialPlan}
          run={run}
          onClose={closeDialog}
        />
      )}
      {dialog === 'reference' && detail && (
        <ReferenceComposer
          detail={detail}
          onClose={closeDialog}
          onSaved={() => {
            load().catch(() => {});
            setDialog('references');
          }}
          onReport={() => {
            closeDialog();
            safety(peer);
          }}
        />
      )}
      {dialog === 'references' && detail && (
        <ReferencesList profile={detail.profile} onClose={closeDialog} />
      )}
      {dialog &&
        !['plan', 'reference', 'references'].includes(dialog) &&
        dialog?.mode !== 'plan' &&
        detail && (
          <DateDialog
            key={
              typeof dialog === 'string'
                ? dialog
                : dialog.mode + (dialog.invitationId || dialog.proposalId)
            }
            mode={typeof dialog === 'string' ? dialog : dialog.mode}
            invitationId={dialog.invitationId}
            proposalId={dialog.proposalId}
            detail={detail}
            user={user}
            onClose={closeDialog}
            onCoordinate={() => setDialog('plan')}
            run={run}
          />
        )}
    </div>
  );
}
function HeartIcon() {
  return <span aria-hidden="true">♥</span>;
}
