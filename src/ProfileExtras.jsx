import React, { useEffect, useRef, useState } from 'react';
import { Plus, X, LoaderCircle } from 'lucide-react';
import { api } from './api';
import { t } from './locale.mjs';
import { Modal, Button } from './Shared';
import { extrasProfileUpdate } from './profile-completion.mjs';
import ProfilePrompts, { PromptQuestionPicker } from './ProfilePrompts';
import { promptByCode } from '../server/profile-prompts.mjs';

export default function ProfileExtras({ user, onClose, onSaved }) {
  const [languages, setLanguages] = useState(() =>
    structuredClone(user.community?.languages || []),
  );
  const [countries, setCountries] = useState(() => [...(user.community?.countries || [])]);
  const [countriesChanged, setCountriesChanged] = useState(false);
  const [country, setCountry] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [prompts, setPrompts] = useState(() => structuredClone(user.community?.prompts || []));
  const [picker, setPicker] = useState(null);
  const [undo, setUndo] = useState(null);
  const [consent, setConsent] = useState(!!user.community?.sensitiveConsent);
  const lastPicker = useRef(null);
  useEffect(() => {
    if (picker !== null) lastPicker.current = picker;
    else if (lastPicker.current !== null) {
      const targets = document.querySelectorAll('.profile-prompts textarea');
      (targets[lastPicker.current] || document.querySelector('.profile-prompt-empty'))?.focus();
      lastPicker.current = null;
    }
  }, [picker]);
  function useQuestion(code) {
    if (prompts[picker]?.code !== code) {
      setUndo({
        prompts: structuredClone(prompts),
        message: prompts[picker]?.answer
          ? 'La respuesta anterior se borró. Puedes deshacer el cambio.'
          : 'Pregunta agregada.',
      });
      setPrompts((items) =>
        items[picker]
          ? items.map((item, i) => (i === picker ? { code, answer: '' } : item))
          : [...items, { code, answer: '' }],
      );
    }
    setPicker(null);
  }
  function addCountry() {
    const value = country.trim().replace(/\s+/g, ' ');
    if (!value) return;
    if (countries.length >= 12) {
      setError('Puedes agregar hasta 12 países.');
      return;
    }
    const key = (text) =>
      text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('es');
    if (!countries.some((item) => key(item) === key(value))) {
      setCountries([...countries, value]);
      setCountriesChanged(true);
    }
    setCountry('');
    setError('');
  }
  async function save(event) {
    event.preventDefault();
    setError('');
    if (prompts.some((item) => !item.answer.trim())) {
      setError('Responde la pregunta o quítala antes de guardar.');
      return;
    }
    if (country.trim()) {
      setError('Agrega el país escrito o vacía el campo antes de guardar.');
      return;
    }
    if (languages.some((item) => !item.language.trim())) {
      setError('Escribe el idioma o quita la fila vacía.');
      return;
    }
    setBusy(true);
    try {
      const next = await api('/me', {
        method: 'PUT',
        body: extrasProfileUpdate(
          user,
          { languages, countries, prompts, sensitiveConsent: consent },
          countriesChanged,
        ),
      });
      onSaved(next);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={t(picker !== null ? 'Elige tu pregunta' : 'Más sobre ti')}
      className={'profile-extras' + (picker !== null ? ' prompt-picker-modal' : '')}
      onClose={busy ? () => {} : picker !== null ? () => setPicker(null) : onClose}
    >
      {picker !== null ? (
        <PromptQuestionPicker
          key={picker}
          prompts={prompts}
          index={picker}
          onUse={useQuestion}
          onCancel={() => setPicker(null)}
        />
      ) : (
        <form className="form" onSubmit={save}>
          <span className="label-strip">{t('A TU RITMO')}</span>
          <h1>{t('MÁS SOBRE TI')}</h1>
          <p className="hint">
            {t('Preguntas, idiomas y viajes son opcionales. Comparte lo que quieras.')}
          </p>
          <ProfilePrompts
            prompts={prompts}
            busy={busy}
            onPick={setPicker}
            onChange={(next, removed) => {
              setUndo(
                removed
                  ? { prompts: structuredClone(prompts), message: 'Pregunta quitada.' }
                  : null,
              );
              setPrompts(next);
            }}
          />
          {undo && (
            <div className="prompt-undo" role="status">
              <span>{t(undo.message)}</span>
              <button
                type="button"
                className="text-link"
                disabled={busy}
                onClick={() => {
                  setPrompts(undo.prompts);
                  setUndo(null);
                }}
              >
                {t('Deshacer')}
              </button>
            </div>
          )}
          {!user.community?.sensitiveConsent &&
            prompts.some((item) => promptByCode(item.code)?.category === 'basada') && (
              <label className="checkbox-label prompt-consent">
                <input
                  type="checkbox"
                  checked={consent}
                  disabled={busy}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                <span>
                  {t('Quiero publicar estas respuestas sobre política en mi perfil.')}{' '}
                  <a href="/privacidad" target="_blank" rel="noreferrer">
                    {t('Ver privacidad')}
                  </a>
                </span>
              </label>
            )}
          <fieldset disabled={busy} className="profile-extras-fields">
            <legend>{t('IDIOMAS')}</legend>
            {languages.map((item, i) => (
              <div className="profile-language-row" key={i}>
                <label>
                  <span className="sr-only">{t('Idioma ') + (i + 1)}</span>
                  <input
                    maxLength={60}
                    value={item.language}
                    onChange={(e) =>
                      setLanguages(
                        languages.map((v, j) => (i === j ? { ...v, language: e.target.value } : v)),
                      )
                    }
                  />
                </label>
                <label>
                  <span className="sr-only">{t('Nivel del idioma ') + (i + 1)}</span>
                  <select
                    value={item.level}
                    onChange={(e) =>
                      setLanguages(
                        languages.map((v, j) => (i === j ? { ...v, level: e.target.value } : v)),
                      )
                    }
                  >
                    {['Nativo', 'Avanzado', 'Intermedio', 'Básico'].map((level) => (
                      <option key={level} value={level}>
                        {t(level)}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={t('Quitar idioma ') + (i + 1)}
                  onClick={() => setLanguages(languages.filter((_, j) => j !== i))}
                >
                  <X size={17} />
                </button>
              </div>
            ))}
            {languages.length < 8 && (
              <button
                type="button"
                className="text-link"
                onClick={() => setLanguages([...languages, { language: '', level: 'Básico' }])}
              >
                <Plus size={15} />
                {t('Agregar idioma')}
              </button>
            )}
          </fieldset>
          <fieldset disabled={busy} className="profile-extras-fields">
            <legend>{t('¿HAS VIAJADO?')}</legend>
            <div className="profile-country-count">
              <span>{t('Países que conoces')}</span>
              <b>
                {countriesChanged
                  ? countries.length
                  : user.community?.countryCount || countries.length}
              </b>
            </div>
            <label htmlFor="profile-country">{t('Agregar país')}</label>
            <div className="profile-country-input">
              <input
                id="profile-country"
                maxLength={60}
                value={country}
                placeholder={t('Escribe un país')}
                onChange={(e) => setCountry(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    addCountry();
                  }
                }}
              />
              <button
                type="button"
                disabled={!country.trim() || countries.length >= 12}
                onClick={addCountry}
              >
                {t('Agregar')}
              </button>
            </div>
            <div className="profile-country-tags">
              {countries.map((value, i) => (
                <button
                  key={i}
                  type="button"
                  aria-label={t('Quitar país ') + value}
                  onClick={() => {
                    setCountries(countries.filter((_, j) => j !== i));
                    setCountriesChanged(true);
                  }}
                >
                  {value}
                  <X size={14} />
                </button>
              ))}
            </div>
            <small className="hint">
              {t('Al editar la lista, el total se calcula con los países que agregas.')}
            </small>
          </fieldset>
          {error && (
            <p className="form-error" role="alert">
              {t(error)}
            </p>
          )}
          <div className="profile-extras-actions">
            <Button disabled={busy}>
              {busy ? <LoaderCircle className="spin" size={18} /> : t('GUARDAR')}
            </Button>
            <button type="button" className="text-link" disabled={busy} onClick={onClose}>
              {t('Cancelar')}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
