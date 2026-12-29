import { assistCredits, creditsFor, MESSAGE_MAX, MESSAGE_MIN } from '@marea/ai/browser';
import { assistant, createTranslator, type Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import { Button, TextArea } from '@marea/ui';
import { useEffect, useRef } from 'react';
import { KeyOffer } from '../../../components/connect-key.tsx';
import { TalkMessage } from './talk-message.tsx';
import type { Assistant } from './use-assistant.ts';

const t = createTranslator(assistant);

interface AssistantPanelProps {
  locale: Locale;
  siteId: string;
  site: Site;
  keyConnected: boolean;
  assistant: Assistant;
}

export function AssistantPanel({
  locale,
  siteId,
  site,
  keyConnected,
  assistant: ai,
}: Readonly<AssistantPanelProps>) {
  const input = useRef<HTMLTextAreaElement>(null);
  const wasBusy = useRef(ai.busy);
  const cost = keyConnected
    ? t(locale, 'costOwnKey')
    : t(locale, 'cost', { credits: assistCredits(ai.depth) });
  const canUndo = !ai.busy && ai.applied === site;

  useEffect(() => {
    if (wasBusy.current && !ai.busy && document.activeElement === document.body) {
      input.current?.focus();
    }
    wasBusy.current = ai.busy;
  }, [ai.busy]);

  return (
    <div className="grid gap-3 text-sm">
      <form
        className="grid gap-2"
        aria-busy={ai.busy}
        onSubmit={(event) => {
          event.preventDefault();
          void ai.start();
        }}
      >
        <TextArea
          ref={input}
          label={t(locale, 'messageLabel')}
          hint={cost}
          rows={4}
          required
          minLength={MESSAGE_MIN}
          maxLength={MESSAGE_MAX}
          readOnly={ai.busy}
          value={ai.message}
          onChange={(event) => {
            ai.setMessage(event.target.value);
          }}
        />
        <label className="flex min-h-11 items-start gap-2 py-1">
          <input
            type="checkbox"
            className="mt-1 size-5 shrink-0"
            checked={ai.depth === 'redesign'}
            disabled={ai.busy}
            onChange={(event) => {
              ai.setDepth(event.target.checked ? 'redesign' : 'tweak');
            }}
          />
          <span className="min-w-0 wrap-anywhere">{t(locale, 'redesign')}</span>
        </label>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" size="sm" aria-disabled={ai.busy}>
            {t(locale, 'send')}
          </Button>
          {ai.busy ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                ai.cancel();
                input.current?.focus();
              }}
            >
              {t(locale, 'cancel')}
            </Button>
          ) : null}
        </div>
      </form>
      {ai.status ? <p className="font-medium">{ai.status}</p> : null}
      <KeyOffer locale={locale} error={ai.error} usage={ai.usage} />
      {ai.notes.map((note) => (
        <p key={note}>{note}</p>
      ))}
      <TalkMessage
        locale={locale}
        talk={ai.talk}
        cost={cost}
        onPick={(option) => {
          ai.pick(option);
          input.current?.focus();
        }}
      />
      {ai.reply ? <p className="rounded-lg bg-s3 p-2.5 wrap-anywhere">{ai.reply}</p> : null}
      {ai.steps.length > 0 ? (
        <ol aria-label={t(locale, 'stepsLabel')} className="grid gap-1">
          {ai.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      ) : null}
      {canUndo ? (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            ai.undoAll();
            input.current?.focus();
          }}
        >
          {t(locale, 'undoAll')}
        </Button>
      ) : null}
      <a href={`/editar/${siteId}/comecar`} className="underline">
        {t(locale, 'wholePage', { credits: creditsFor('create_page') })}
      </a>
    </div>
  );
}
