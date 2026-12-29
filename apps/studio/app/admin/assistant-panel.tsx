import { creditsFor, MESSAGE_MAX, MESSAGE_MIN, messageSchema } from '@marea/ai/browser';
import { assistantPath, type AssistantAnswer, type PanelModuleId } from '@marea/apps-kit';
import { createTranslator, panelAssistant, translateError, type Locale } from '@marea/i18n';
import { adminPath } from '@marea/schema';
import { useEffect, useRef, type RefObject } from 'react';
import { Link } from 'react-router';
import { useLocale } from '../components/use-locale.ts';
import { numberFormat } from '../lib/number-format.ts';
import {
  acceptNotice,
  ask,
  closeForNavigation,
  loadNotice,
  setDraft,
  setOpen,
  takeFocusRequest,
  useAssistantState,
  type Entry,
} from './assistant-store.ts';
import { PreparedCard, preparedText } from './assistant-prepared.tsx';
import { formatMoney, t } from './panel-ui.tsx';
import { useDrawerLayout } from './use-drawer-layout.ts';

const ta = createTranslator(panelAssistant);

const NBSP = String.fromCodePoint(160);

const FIELD =
  'min-h-11 w-full rounded-xl border border-line-strong bg-surface px-3 py-2 text-base text-ink';

const PRIMARY =
  'min-h-11 rounded-xl border border-action bg-action px-4 font-semibold text-on-action aria-disabled:opacity-60 motion-reduce:transition-none';

const GHOST =
  'min-h-11 rounded-xl border border-line-strong bg-surface px-3 text-start text-sm font-semibold text-ink hover:bg-s2 motion-reduce:transition-none';

const ICON_BUTTON =
  'grid size-11 shrink-0 place-items-center rounded-xl border border-line-strong bg-surface text-ink hover:bg-s2 motion-reduce:transition-none';

const SCREEN_LABELS = {
  '': 'panelNavHome',
  '/assinantes': 'panelNavSubscribers',
  '/cobrancas': 'panelNavCharges',
  '/ajustes': 'panelNavSettings',
  '/mensagens': 'panelNavMessages',
  '/lista': 'panelNavMailing',
} as const;

const CHIPS = [
  { key: 'chipHome', module: null },
  { key: 'chipLate', module: 'plans' },
  { key: 'chipRevenue', module: 'plans' },
  { key: 'chipMessages', module: 'contact' },
  { key: 'chipMailing', module: 'mailing' },
] as const satisfies readonly { key: string; module: PanelModuleId | null }[];

const countOf = (locale: Locale, value: number | null) => numberFormat(locale).format(value ?? 0);

function answerText(locale: Locale, answer: AssistantAnswer) {
  const { intent, available, value, prepared } = answer;
  if (intent === 'unknown') return ta(locale, 'answerUnknown');
  if (!available) return ta(locale, 'answerUnavailable');
  if (prepared) return preparedText(locale, prepared);
  const count = countOf(locale, value);
  switch (intent) {
    case 'home_open':
      return ta(locale, 'answerHomeOpen');
    case 'plans_active':
      return ta(locale, 'answerPlansActive', { count });
    case 'plans_trial':
      return ta(locale, 'answerPlansTrial', { count });
    case 'plans_past_due':
      return ta(locale, 'answerPlansPastDue', { count });
    case 'plans_monthly':
      return ta(locale, 'answerPlansMonthly', { amount: formatMoney(locale, value ?? 0) });
    case 'plans_overdue_charges':
      return ta(locale, 'answerPlansOverdue', { count });
    case 'plans_pending_charges':
      return ta(locale, 'answerPlansPending', { count });
    case 'subscribers_open':
      return ta(locale, 'answerSubscribersOpen');
    case 'charges_open':
      return ta(locale, 'answerChargesOpen');
    case 'settings_open':
      return ta(locale, 'answerSettingsOpen');
    case 'messages_new':
      return ta(locale, 'answerMessagesNew', { count });
    case 'messages_total':
      return ta(locale, 'answerMessagesTotal', { count });
    case 'messages_open':
      return ta(locale, 'answerMessagesOpen');
    case 'mailing_total':
      return ta(locale, 'answerMailingTotal', { count });
    case 'mailing_open':
      return ta(locale, 'answerMailingOpen');
    case 'action_extra_days':
    case 'action_change_plan':
    case 'action_charge_again':
    case 'action_cancel':
      return ta(locale, 'answerUnknown');
  }
}

function entryText(locale: Locale, entry: Entry) {
  if (entry.who === 'me') return entry.text;
  if ('answer' in entry) return answerText(locale, entry.answer);
  const note = entry.refunded ? ` ${ta(locale, 'noCredit')}` : '';
  return `${translateError(locale, entry.error)}${note}`;
}

const lengthOf = (text: string) => Array.from(text.normalize('NFC').trim()).length;

const BUBBLE = {
  me: 'ms-auto bg-action text-on-action rounded-2xl rounded-ee-md',
  ai: 'me-auto bg-s2 text-ink rounded-2xl rounded-es-md',
} as const;

function OpenLink({
  siteId,
  answer,
  locale,
}: Readonly<{ siteId: string; answer: AssistantAnswer; locale: Locale }>) {
  const drawer = useDrawerLayout();
  const path = assistantPath(answer.intent);
  const label = Object.entries(SCREEN_LABELS).find(([known]) => known === path)?.[1];
  if (!answer.available || path === null || label === undefined) return null;
  const screen = t(locale, label);
  const target = `${adminPath(siteId)}${path}`;
  return (
    <Link
      to={target}
      className="mt-1 inline-flex min-h-11 items-center font-semibold underline"
      onClick={() => {
        if (drawer) closeForNavigation(siteId, target);
      }}
    >
      {ta(locale, 'openScreen', { screen })}
    </Link>
  );
}

function Messages({
  siteId,
  entries,
  busy,
}: Readonly<{ siteId: string; entries: readonly Entry[]; busy: boolean }>) {
  const locale = useLocale();
  return (
    <ul className="grid min-w-0 gap-2">
      {entries.map((entry) => (
        <li key={entry.id} className={`grid min-w-0 max-w-[88%] px-3 py-2 ${BUBBLE[entry.who]}`}>
          <span className="sr-only">{ta(locale, entry.who === 'me' ? 'you' : 'assistant')}: </span>
          <span className="wrap-anywhere whitespace-pre-line">{entryText(locale, entry)}</span>
          {'answer' in entry ? (
            <>
              <PreparedCard siteId={siteId} answer={entry.answer} busy={busy} />
              <OpenLink siteId={siteId} answer={entry.answer} locale={locale} />
            </>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function Notice({ siteId, error }: Readonly<{ siteId: string; error: string | null }>) {
  const locale = useLocale();
  return (
    <section aria-labelledby="assistant-notice" className="grid gap-3 rounded-2xl bg-s2 p-4">
      <h3 id="assistant-notice" className="font-bold">
        {ta(locale, 'noticeTitle')}
      </h3>
      <p className="wrap-anywhere">{ta(locale, 'noticeBody')}</p>
      {error ? (
        <p role="alert" className="font-semibold text-er wrap-anywhere">
          {error}
        </p>
      ) : null}
      <button
        id="assistant-accept"
        type="button"
        className={PRIMARY}
        onClick={() => {
          void acceptNotice(siteId);
        }}
      >
        {ta(locale, 'noticeAccept')}
      </button>
    </section>
  );
}

function limitMessage(locale: Locale, text: string) {
  const count = lengthOf(text);
  if (count === 0) return null;
  if (count < MESSAGE_MIN) return ta(locale, 'tooShort', { min: MESSAGE_MIN });
  if (count > MESSAGE_MAX) return ta(locale, 'tooLong', { count, max: MESSAGE_MAX });
  return null;
}

function Composer({
  siteId,
  draft,
  busy,
}: Readonly<{ siteId: string; draft: string; busy: boolean }>) {
  const locale = useLocale();
  const input = useRef<HTMLTextAreaElement>(null);
  const send = useRef<HTMLButtonElement>(null);
  const wasBusy = useRef(busy);
  const problem = limitMessage(locale, draft);
  const valid = messageSchema.safeParse(draft).success;

  useEffect(() => {
    const active = document.activeElement;
    const lost = active === document.body || active === send.current;
    if (wasBusy.current && !busy && lost) input.current?.focus();
    wasBusy.current = busy;
  }, [busy]);

  const submit = () => {
    if (busy || !valid) return;
    void ask(siteId, draft.trim(), true);
  };

  return (
    <form
      aria-busy={busy}
      className="grid gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <label
        htmlFor="assistant-input"
        className="text-sm font-medium [@media(max-height:30rem)]:sr-only"
      >
        {ta(locale, 'inputLabel')}
      </label>
      <textarea
        id="assistant-input"
        ref={input}
        rows={2}
        value={draft}
        readOnly={busy}
        aria-invalid={problem ? true : undefined}
        aria-describedby="assistant-hint"
        placeholder={ta(locale, 'inputPlaceholder')}
        className={FIELD}
        onChange={(event) => {
          setDraft(siteId, event.target.value);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
      />
      <div id="assistant-hint" className="grid gap-0.5 text-[13px] text-text-2">
        <p>{ta(locale, 'counter', { count: lengthOf(draft), max: MESSAGE_MAX })}</p>
        {problem ? <p className="font-semibold text-er wrap-anywhere">{problem}</p> : null}
        <p className="wrap-anywhere [@media(max-height:30rem)]:hidden">
          {ta(locale, 'cost', { credits: creditsFor('adjust') })}
        </p>
      </div>
      <button ref={send} type="submit" aria-disabled={busy || !valid} className={PRIMARY}>
        {ta(locale, 'send')}
      </button>
    </form>
  );
}

function Suggestions({
  siteId,
  modules,
  busy,
}: Readonly<{ siteId: string; modules: readonly PanelModuleId[]; busy: boolean }>) {
  const locale = useLocale();
  const chips = CHIPS.filter(({ module }) => module === null || modules.includes(module));
  return (
    <ul aria-label={ta(locale, 'suggestions')} className="grid min-w-0 gap-2">
      {chips.map(({ key }) => (
        <li key={key} className="min-w-0">
          <button
            type="button"
            aria-disabled={busy}
            className={`${GHOST} w-full wrap-anywhere`}
            onClick={() => {
              if (!busy) void ask(siteId, ta(locale, key));
            }}
          >
            {ta(locale, key)}
          </button>
        </li>
      ))}
    </ul>
  );
}

function latestAnswer(locale: Locale, entries: readonly Entry[]) {
  const last = entries.at(-1);
  if (last?.who !== 'ai') return '';
  return `${entryText(locale, last)}${last.id % 2 === 0 ? NBSP : ''}`;
}

interface PanelProps {
  siteId: string;
  modules: readonly PanelModuleId[];
}

export function AssistantPanel({ siteId, modules }: Readonly<PanelProps>) {
  const locale = useLocale();
  const { accepted, noticeError, busy, draft, entries } = useAssistantState(siteId);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void loadNotice(siteId);
  }, [siteId]);

  useEffect(() => {
    if (accepted === null) {
      document.getElementById('panel-assistant')?.focus();
      return;
    }
    if (!takeFocusRequest()) return;
    document.getElementById(accepted ? 'assistant-input' : 'assistant-accept')?.focus();
  }, [accepted]);

  useEffect(() => {
    const area = scroller.current;
    if (area) area.scrollTop = area.scrollHeight;
  }, [entries.length, busy, accepted]);

  const close = () => {
    setOpen(siteId, false);
  };

  return (
    <aside
      id="panel-assistant"
      aria-labelledby="assistant-title"
      tabIndex={-1}
      className="fixed inset-y-0 right-0 z-30 flex w-full max-w-[22.5rem] flex-col border-l border-line bg-surface shadow-2xl lg:sticky lg:top-0 lg:z-auto lg:h-dvh lg:w-[22.5rem] lg:max-w-none lg:shrink-0 lg:shadow-none outline-none"
      onKeyDown={(event) => {
        if (event.key === 'Escape') close();
      }}
    >
      <div className="flex items-center gap-2 border-b border-line px-4 py-3">
        <h2 id="assistant-title" className="min-w-0 flex-1 text-base font-bold wrap-anywhere">
          {ta(locale, 'title')}
        </h2>
        <button
          type="button"
          aria-label={ta(locale, 'close')}
          className={ICON_BUTTON}
          onClick={close}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
      </div>
      <div
        ref={scroller}
        className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto p-4 text-sm"
      >
        {accepted === false ? (
          <Notice
            siteId={siteId}
            error={noticeError ? translateError(locale, noticeError) : null}
          />
        ) : null}
        {accepted === true ? (
          <>
            {entries.length === 0 ? (
              <>
                <p className="text-text-2 wrap-anywhere">{ta(locale, 'intro')}</p>
                <Suggestions siteId={siteId} modules={modules} busy={busy} />
              </>
            ) : null}
            <Messages siteId={siteId} entries={entries} busy={busy} />
            {busy ? (
              <p aria-hidden="true" className="me-auto rounded-2xl bg-s2 px-3 py-2">
                {ta(locale, 'thinking')}
              </p>
            ) : null}
          </>
        ) : null}
        {accepted === null ? <p>{ta(locale, 'thinking')}</p> : null}
        <p role="status" className="sr-only">
          {busy ? ta(locale, 'thinking') : latestAnswer(locale, entries)}
        </p>
      </div>
      {accepted === true ? (
        <div className="shrink-0 border-t border-line p-4 [@media(max-height:30rem)]:py-2">
          <Composer siteId={siteId} draft={draft} busy={busy} />
        </div>
      ) : null}
    </aside>
  );
}

export function AssistantToggle({
  siteId,
  toggleRef,
}: Readonly<{ siteId: string; toggleRef: RefObject<HTMLButtonElement | null> }>) {
  const locale = useLocale();
  const { open } = useAssistantState(siteId);
  const label = ta(locale, 'title');
  return (
    <button
      ref={toggleRef}
      type="button"
      aria-expanded={open}
      aria-controls="panel-assistant"
      aria-label={label}
      title={label}
      className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl border px-3 font-semibold motion-reduce:transition-none ${open ? 'border-line-strong bg-acbg text-actx' : 'border-action bg-action text-on-action'}`}
      onClick={() => {
        setOpen(siteId, !open);
      }}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
        <path d="M19 16v4M17 18h4" />
      </svg>
      <span className="hidden sm:inline">{label}</span>
    </button>
  );
}
