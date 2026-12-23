import { createTranslator, subscribe, type Locale } from '@marea/i18n';
import {
  documentDigits,
  SUBSCRIBER_LIMITS,
  SUBSCRIPTION_CURRENCY,
  type SubscribeStatus,
  type SubscriptionCycle,
} from '@marea/schema';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type RefObject,
  type SyntheticEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { translate } from './labels.ts';
import { formatMinor } from './money.ts';
import { FOCUSABLE } from './overlay-host.tsx';
import {
  FIELDS,
  invalidFields,
  submitSubscription,
  type Entry,
  type Field,
  type Problem,
} from './subscribe-submit.ts';
import { useVisitorCheck, type CheckPhase } from './use-visitor-check.ts';

const t = createTranslator(subscribe);

interface CycleOption {
  cycle: SubscriptionCycle;
  amountMinor: number;
}

export interface SubscribeOffer {
  planId: string;
  planName: string;
  options: readonly CycleOption[];
  trialDays: number;
  annualDiscount: number;
  privacyUrl: string | undefined;
}

interface SubscribeDialogProps {
  offer: SubscribeOffer;
  frame: string;
  lang: Locale;
  opener: HTMLElement;
  onClose: () => void;
}

const INVALID_TEXT = {
  name: 'invalidName',
  email: 'invalidEmail',
  document: 'invalidDocument',
} as const satisfies Record<Field, string>;

const CHECK_TEXT = {
  loading: 'checking',
  expired: 'expired',
  failed: 'checkFailed',
  ready: undefined,
} as const satisfies Record<CheckPhase, string | undefined>;

const normalized = (values: Entry): Entry => ({
  name: values.name.trim(),
  email: values.email.trim(),
  document: documentDigits(values.document),
});

const TABBABLE = `${FOCUSABLE}, iframe`;

function keepFocusInside(event: ReactKeyboardEvent<HTMLElement>) {
  if (event.key !== 'Tab') return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>(TABBABLE));
  if (items.length === 0) return;
  const index = items.findIndex((item) => item === document.activeElement);
  const leavingStart = event.shiftKey && index <= 0;
  const leavingEnd = !event.shiftKey && index === items.length - 1;
  if (!leavingStart && !leavingEnd) return;
  event.preventDefault();
  items.at(leavingStart ? -1 : 0)?.focus();
}

function useModal(opener: HTMLElement, onEscape: () => void, first: RefObject<HTMLElement | null>) {
  const escape = useRef(onEscape);

  useEffect(() => {
    escape.current = onEscape;
  });

  useEffect(() => {
    const site = opener.closest('.mb-site');
    const root = document.documentElement;
    const overflow = root.style.overflow;
    site?.setAttribute('inert', '');
    root.style.overflow = 'hidden';
    first.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') escape.current();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      site?.removeAttribute('inert');
      root.style.overflow = overflow;
      if (opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [opener, first]);
}

interface TextFieldProps {
  field: Field;
  lang: Locale;
  value: string;
  invalid: boolean;
  hint?: string | undefined;
  onChange: (value: string) => void;
  attributes: InputHTMLAttributes<HTMLInputElement>;
  inputRef?: RefObject<HTMLInputElement | null> | undefined;
}

function TextField({
  field,
  lang,
  value,
  invalid,
  hint,
  onChange,
  attributes,
  inputRef,
}: Readonly<TextFieldProps>) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const described = [hint ? hintId : '', invalid ? errorId : ''].filter(Boolean).join(' ');
  return (
    <div className="mb-subscribe-field">
      <label htmlFor={id}>{t(lang, field)}</label>
      <input
        id={id}
        name={field}
        ref={inputRef}
        value={value}
        aria-required="true"
        aria-invalid={invalid}
        aria-describedby={described || undefined}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        {...attributes}
      />
      {hint ? <p id={hintId}>{hint}</p> : null}
      {invalid ? (
        <p id={errorId} className="mb-subscribe-error">
          {t(lang, INVALID_TEXT[field])}
        </p>
      ) : null}
    </div>
  );
}

interface CycleChoiceProps {
  offer: SubscribeOffer;
  lang: Locale;
  cycle: SubscriptionCycle;
  onChange: (cycle: SubscriptionCycle) => void;
}

function cycleLabel(option: CycleOption, offer: SubscribeOffer, lang: Locale) {
  const per = translate(lang, option.cycle === 'year' ? 'pricing.perYear' : 'pricing.perMonth');
  const amount = formatMinor(option.amountMinor, SUBSCRIPTION_CURRENCY, lang);
  const save =
    option.cycle === 'year' && offer.annualDiscount > 0
      ? ` · ${translate(lang, 'pricing.yearlySave', { percent: offer.annualDiscount })}`
      : '';
  return `${t(lang, option.cycle)} · ${amount}${per}${save}`;
}

function CycleChoice({ offer, lang, cycle, onChange }: Readonly<CycleChoiceProps>) {
  const { options } = offer;
  if (options.length < 2) {
    return (
      <>
        {options.map((option) => (
          <p key={option.cycle} className="mb-subscribe-price">
            {cycleLabel(option, offer, lang)}
          </p>
        ))}
      </>
    );
  }
  return (
    <fieldset className="mb-subscribe-cycles">
      <legend>{t(lang, 'cycle')}</legend>
      {options.map((option) => (
        <label key={option.cycle} className="mb-subscribe-cycle">
          <input
            type="radio"
            name="cycle"
            value={option.cycle}
            checked={cycle === option.cycle}
            onChange={() => {
              onChange(option.cycle);
            }}
          />
          <span>{cycleLabel(option, offer, lang)}</span>
        </label>
      ))}
    </fieldset>
  );
}

interface DoneViewProps {
  lang: Locale;
  titleId: string;
  status: SubscribeStatus;
  email: string;
  onClose: () => void;
}

function DoneView({ lang, titleId, status, email, onClose }: Readonly<DoneViewProps>) {
  const heading = useRef<HTMLHeadingElement>(null);
  const statusId = `${titleId}-status`;

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="mb-subscribe-done">
      <h2 id={titleId} ref={heading} tabIndex={-1} aria-describedby={statusId}>
        {t(lang, 'doneTitle')}
      </h2>
      <p id={statusId} role="status">
        {t(lang, status === 'trial' ? 'doneTrial' : 'donePending', { email })}
      </p>
      <button type="button" className="mb-subscribe-submit" onClick={onClose}>
        {t(lang, 'close')}
      </button>
    </div>
  );
}

function Consent({ lang, privacyUrl }: Readonly<{ lang: Locale; privacyUrl: string | undefined }>) {
  return (
    <p className="mb-subscribe-consent">
      {t(lang, 'consent')}
      {privacyUrl ? (
        <>
          {' '}
          <a href={privacyUrl} target="_blank" rel="noopener noreferrer">
            {translate(lang, 'notice.privacy')}
          </a>
        </>
      ) : null}
    </p>
  );
}

interface CheckAreaProps {
  lang: Locale;
  slot: RefObject<HTMLDivElement | null>;
  phase: CheckPhase;
  sending: boolean;
  onRetry: () => void;
}

function CheckArea({ lang, slot, phase, sending, onRetry }: Readonly<CheckAreaProps>) {
  const checkText = CHECK_TEXT[phase];
  const status = sending ? t(lang, 'sending') : checkText && t(lang, checkText);
  return (
    <>
      <div ref={slot} className="mb-subscribe-check" />
      <p className="mb-subscribe-status" role="status">
        {status}
      </p>
      {phase === 'failed' ? (
        <button type="button" className="mb-subscribe-retry" onClick={onRetry}>
          {t(lang, 'retry')}
        </button>
      ) : null}
    </>
  );
}

const DOCUMENT_LENGTH = 14;

const ATTRIBUTES: Record<Field, InputHTMLAttributes<HTMLInputElement>> = {
  name: { type: 'text', autoComplete: 'name', maxLength: SUBSCRIBER_LIMITS.name },
  email: {
    type: 'email',
    autoComplete: 'email',
    inputMode: 'email',
    maxLength: SUBSCRIBER_LIMITS.email,
    autoCapitalize: 'off',
    spellCheck: false,
  },
  document: {
    type: 'text',
    autoComplete: 'off',
    inputMode: 'numeric',
    spellCheck: false,
  },
};

export function SubscribeDialog({
  offer,
  frame,
  lang,
  opener,
  onClose,
}: Readonly<SubscribeDialogProps>) {
  const titleId = useId();
  const firstField = useRef<HTMLInputElement>(null);
  const [font] = useState(() => getComputedStyle(opener).fontFamily);
  const [values, setValues] = useState<Entry>({ name: '', email: '', document: '' });
  const [cycle, setCycle] = useState<SubscriptionCycle>(offer.options[0]?.cycle ?? 'month');
  const [invalid, setInvalid] = useState<readonly Field[]>([]);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<Problem | undefined>(undefined);
  const [done, setDone] = useState<{ status: SubscribeStatus; email: string } | undefined>(
    undefined,
  );
  const { slot, phase, token, renew, retry } = useVisitorCheck(frame, lang);
  const dialog = useRef<HTMLDivElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  const close = () => {
    if (!sending) onClose();
  };
  useModal(opener, close, firstField);

  const submit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const secret = token();
    if (sending || secret === undefined) return;
    const entry = normalized(values);
    const wrong = invalidFields(entry);
    setInvalid(wrong);
    if (wrong[0]) {
      const target = event.currentTarget.elements.namedItem(wrong[0]);
      if (target instanceof HTMLElement) target.focus();
      return;
    }
    setProblem(undefined);
    dialog.current?.focus({ preventScroll: true });
    setSending(true);
    const outcome = await submitSubscription(frame, {
      planId: offer.planId,
      cycle,
      entry,
      token: secret,
    });
    setSending(false);
    if ('status' in outcome) {
      setDone({ status: outcome.status, email: entry.email });
      return;
    }
    setProblem(outcome.problem);
    renew();
  };

  useEffect(() => {
    if (problem) alert.current?.focus({ preventScroll: true });
  }, [problem]);

  return createPortal(
    <div
      className="mb-subscribe-backdrop"
      lang={lang}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        className="mb-subscribe"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        ref={dialog}
        onKeyDown={keepFocusInside}
        style={{ fontFamily: font }}
      >
        <button
          type="button"
          className="mb-subscribe-close"
          aria-label={t(lang, 'close')}
          disabled={sending}
          onClick={close}
        >
          <span aria-hidden="true">×</span>
        </button>
        {done ? (
          <DoneView
            lang={lang}
            titleId={titleId}
            status={done.status}
            email={done.email}
            onClose={onClose}
          />
        ) : (
          <form
            noValidate
            onSubmit={(event) => {
              void submit(event);
            }}
          >
            <h2 id={titleId}>{t(lang, 'title', { plan: offer.planName })}</h2>
            {offer.trialDays > 0 ? (
              <p className="mb-subscribe-trial">
                {translate(lang, 'pricing.trial', { days: offer.trialDays })}
              </p>
            ) : null}
            <CycleChoice offer={offer} lang={lang} cycle={cycle} onChange={setCycle} />
            {FIELDS.map((field) => (
              <TextField
                key={field}
                field={field}
                lang={lang}
                value={values[field]}
                invalid={invalid.includes(field)}
                hint={field === 'document' ? t(lang, 'documentHint') : undefined}
                inputRef={field === 'name' ? firstField : undefined}
                attributes={ATTRIBUTES[field]}
                onChange={(value) => {
                  setValues((before) => ({
                    ...before,
                    [field]:
                      field === 'document'
                        ? documentDigits(value).slice(0, DOCUMENT_LENGTH)
                        : value,
                  }));
                }}
              />
            ))}
            <Consent lang={lang} privacyUrl={offer.privacyUrl} />
            <CheckArea lang={lang} slot={slot} phase={phase} sending={sending} onRetry={retry} />
            {problem ? (
              <p className="mb-subscribe-problem" role="alert" tabIndex={-1} ref={alert}>
                {t(lang, problem)}
              </p>
            ) : null}
            <button
              type="submit"
              className="mb-subscribe-submit"
              disabled={phase !== 'ready' || sending}
            >
              {sending ? t(lang, 'sending') : t(lang, 'submit')}
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
