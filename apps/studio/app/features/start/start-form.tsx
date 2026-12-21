import { createTranslator, studio, translateError, type Locale } from '@marea/i18n';
import { Button, TextArea } from '@marea/ui';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { KeyOffer } from '../../components/connect-key.tsx';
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
}: Readonly<StartFormProps>) {
  const [description, setDescription] = useState('');
  const [phase, setPhase] = useState<Phase>({ type: 'idle' });
  const [mustConfirm, setMustConfirm] = useState(needsConfirm);
  const [confirmed, setConfirmed] = useState(false);
  const requestId = useRef('');
  const field = useRef<HTMLTextAreaElement>(null);
  const working = phase.type === 'working';

  useEffect(() => {
    if (field.current) setDescription(field.current.value);
  }, []);

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (working) return;
    requestId.current ||= newId();
    setPhase({ type: 'working' });
    const result = await start(requestId.current, description, mustConfirm && confirmed);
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
    <form className="grid gap-3" aria-busy={working} onSubmit={(event) => void submit(event)}>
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
          setDescription(event.target.value);
        }}
      />
      {mustConfirm ? (
        <label className="flex items-start gap-2 text-sm">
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
      <Button type="submit" disabled={working}>
        {t(locale, working ? 'startWorking' : 'startSubmit')}
      </Button>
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
      <a href={`/editar/${siteId}`} className="font-semibold underline">
        {t(locale, 'startEditByHand')}
      </a>
    </form>
  );
}
