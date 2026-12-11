import React, { useEffect, useRef, useState } from 'react';
import { Check, Pencil, Plus, X } from 'lucide-react';
import { PROFILE_PROMPTS, PROMPT_LIMITS, promptByCode } from '../server/profile-prompts.mjs';
import { t } from './locale.mjs';
import { Button } from './Shared';

export function PromptQuestionPicker({ prompts, index, onUse, onCancel }) {
  const [category, setCategory] = useState('all');
  const unavailable = new Set(prompts.filter((_, i) => i !== index).map((p) => p.code));
  const [selected, setSelected] = useState(
    prompts[index]?.code || PROFILE_PROMPTS.find((p) => !unavailable.has(p.code))?.code,
  );
  const container = useRef(null);
  useEffect(() => {
    container.current?.querySelector('[aria-pressed="true"]')?.focus();
  }, []);
  return (
    <div className="prompt-picker" ref={container}>
      <p className="hint">{t('Elige hasta tres preguntas y respóndelas a tu manera.')}</p>
      <div
        className="segmented prompt-categories"
        role="tablist"
        aria-label={t('Tipos de preguntas')}
      >
        {[
          ['all', 'Todas'],
          ['basada', 'Basadas'],
          ['conocerte', 'Para conocerte'],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={category === value}
            onClick={() => {
              setCategory(value);
              if (value !== 'all' && promptByCode(selected)?.category !== value) setSelected(null);
            }}
            className={category === value ? 'selected' : ''}
          >
            {t(label)}
          </button>
        ))}
      </div>
      <div className="prompt-choices" aria-label={t('Preguntas disponibles')}>
        {PROFILE_PROMPTS.filter((p) => category === 'all' || p.category === category).map((p) => (
          <button
            key={p.code}
            type="button"
            disabled={unavailable.has(p.code)}
            aria-pressed={selected === p.code}
            onClick={() => setSelected(p.code)}
          >
            <span>
              {t(p.text)}
              {unavailable.has(p.code) && <small>{t('Ya en tu perfil')}</small>}
            </span>
            {selected === p.code && <Check size={18} />}
          </button>
        ))}
      </div>
      <div className="prompt-picker-actions">
        <Button
          type="button"
          disabled={!selected || unavailable.has(selected)}
          onClick={() => onUse(selected)}
        >
          {t('USAR ESTA PREGUNTA')}
        </Button>
        <button type="button" className="text-link" onClick={onCancel}>
          {t('Volver sin cambiar')}
        </button>
      </div>
    </div>
  );
}

export default function ProfilePrompts({ prompts, onChange, onPick, busy }) {
  return (
    <fieldset disabled={busy} className="profile-extras-fields profile-prompts">
      <legend>
        {t('TUS PREGUNTAS')} · {prompts.length}/{PROMPT_LIMITS.count}
      </legend>
      <p className="hint">
        {t('Son opcionales. Tus respuestas se muestran en el perfil completo.')}
      </p>
      {prompts.map((item, index) => (
        <div key={item.code} className="profile-prompt-card">
          <div className="profile-prompt-title">
            <label htmlFor={'prompt-answer-' + item.code}>
              {t(promptByCode(item.code)?.text || '')}
            </label>
            <button
              type="button"
              className="icon-button"
              aria-label={t('Cambiar pregunta ') + (index + 1)}
              onClick={() => onPick(index)}
            >
              <Pencil size={16} />
            </button>
          </div>
          <textarea
            id={'prompt-answer-' + item.code}
            rows={3}
            maxLength={PROMPT_LIMITS.answer}
            placeholder={t('Responde con tus palabras…')}
            value={item.answer}
            onChange={(e) =>
              onChange(prompts.map((p, i) => (i === index ? { ...p, answer: e.target.value } : p)))
            }
          />
          <div className="profile-prompt-tools">
            <button
              type="button"
              className="text-link"
              aria-label={t('Quitar pregunta ') + (index + 1)}
              onClick={() =>
                onChange(
                  prompts.filter((_, i) => i !== index),
                  true,
                )
              }
            >
              <X size={14} />
              {t('Quitar')}
            </button>
            <small>
              {item.answer.length}/{PROMPT_LIMITS.answer}
            </small>
          </div>
        </div>
      ))}
      {Array.from({ length: PROMPT_LIMITS.count - prompts.length }, (_, i) => (
        <button
          key={i}
          type="button"
          className="profile-prompt-empty"
          aria-label={t('Agregar pregunta ') + (prompts.length + i + 1)}
          onClick={() => onPick(prompts.length)}
        >
          <Plus size={16} />
          {t('Agrega una pregunta')}
        </button>
      ))}
    </fieldset>
  );
}
