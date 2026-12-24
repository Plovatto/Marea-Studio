import { createTranslator, studio, translateError, type Locale } from '@marea/i18n';
import { vibeSchema } from '@marea/schema';
import { TextArea } from '@marea/ui';
import { useEffect, useId, useRef, useState, type SyntheticEvent } from 'react';
import { KeyOffer } from '../../components/connect-key.tsx';
import { GoalChips, VibePicker } from '../../components/purpose-fields.tsx';
import type { Purpose } from '../../lib/purpose.ts';
import { newRequestId, type Start } from './start.ts';

const t = createTranslator(studio);

type Phase =
  { type: 'idle' } | { type: 'working' } | { type: 'failed'; message: string; error: string };

export interface StartFormProps {
  locale: Locale;
  siteId: string;
  descriptionMin: number;
  descriptionMax: number;
  start: Start;
  onCreated: () => void;
  newId?: () => string;
  needsConfirm: boolean;
  usage: { used: number; quota: number };
  initialPurpose?: Purpose;
}

export function StartForm({
  locale,
  siteId,
  descriptionMin,
  descriptionMax,
  start,
  onCreated,
  newId = newRequestId,
  needsConfirm,
  usage,
  initialPurpose = { goals: [] },
}: Readonly<StartFormProps>) {
  const [description, setDescription] = useState('');
  const [purpose, setPurpose] = useState<Purpose>(initialPurpose);
  const [phase, setPhase] = useState<Phase>({ type: 'idle' });
  const [mustConfirm, setMustConfirm] = useState(needsConfirm);
  const [confirmed, setConfirmed] = useState(false);
  const requestId = useRef('');
  const field = useRef<HTMLTextAreaElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const working = phase.type === 'working';
  const blankHint = useId();

  useEffect(() => {
    if (field.current) setDescription(field.current.value);
    const picked = vibeSchema.safeParse(
      form.current?.querySelector<HTMLInputElement>('.start-vibes input[type="radio"]:checked')
        ?.value,
    );
    if (picked.success) setPurpose((current) => ({ ...current, vibe: picked.data }));
  }, []);

  const changePurpose = (next: Purpose) => {
    requestId.current = '';
    setPurpose(next);
  };

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (working) return;
    requestId.current ||= newId();
    setPhase({ type: 'working' });
    const result = await start(requestId.current, description, mustConfirm && confirmed, purpose);
    if (result.type === 'created') {
      onCreated();
      return;
    }
    if (result.type === 'signedOut') {
      setPhase({ type: 'failed', message: t(locale, 'signedOutNotice'), error: 'signedOut' });
      return;
    }
    if (!result.unanswered && result.error !== 'ai.busy') requestId.current = '';
    if (result.error === 'ai.replace_confirm') setMustConfirm(true);
    const refunded = result.params?.refunded === 1 ? ` ${t(locale, 'startRefunded')}` : '';
    const message = `${translateError(locale, result.error)}${refunded}`;
    setPhase({ type: 'failed', message, error: result.error });
  };

  return (
    <form
      ref={form}
      className="start-form"
      aria-busy={working}
      onSubmit={(event) => void submit(event)}
    >
      <div className="start-panel">
        <TextArea
          ref={field}
          label={t(locale, 'startLabel')}
          hint={t(locale, 'startHint', { min: descriptionMin, max: descriptionMax })}
          name="description"
          rows={6}
          required
          minLength={descriptionMin}
          maxLength={descriptionMax}
          readOnly={working}
          value={description}
          onChange={(event) => {
            requestId.current = '';
            setDescription(event.target.value);
          }}
        />
        {mustConfirm ? (
          <label className="start-confirm flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              name="replace"
              required
              disabled={working}
              checked={confirmed}
              onChange={(event) => {
                setConfirmed(event.target.checked);
              }}
            />
            {t(locale, 'startConfirmReplace')}
          </label>
        ) : null}
        <div className="start-actions">
          <div className="start-goals">
            <GoalChips
              locale={locale}
              purpose={purpose}
              disabled={working}
              onChange={changePurpose}
            />
          </div>
          <button type="submit" className="start-submit" disabled={working}>
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
            </svg>
            {t(locale, working ? 'startWorking' : 'startSubmit')}
          </button>
        </div>
      </div>
      <div className="start-vibes">
        <VibePicker locale={locale} purpose={purpose} disabled={working} onChange={changePurpose} />
      </div>
      <div className="start-feedback">
        {working ? <progress className="w-full" aria-label={t(locale, 'startWorking')} /> : null}
        <p role="status" className="text-sm">
          {working ? t(locale, 'startProgress') : ''}
        </p>
        {phase.type === 'failed' ? (
          <p role="alert" data-error={phase.error} className="font-semibold">
            {phase.message}
          </p>
        ) : null}
        <KeyOffer
          locale={locale}
          error={phase.type === 'failed' ? phase.error : null}
          usage={usage}
        />
      </div>
      <div className="start-options">
        <div className="start-option">
          <a href={`/editar/${siteId}`} aria-describedby={blankHint}>
            {t(locale, 'startEditByHand')}
          </a>
          <span id={blankHint}>{t(locale, 'startBlankHint')}</span>
        </div>
      </div>
    </form>
  );
}
