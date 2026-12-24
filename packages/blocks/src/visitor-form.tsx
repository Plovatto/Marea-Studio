import type { Language } from '@marea/schema';
import { useEffect, useRef, useState, type ReactNode, type SyntheticEvent } from 'react';
import { ActionLink } from './action-link.tsx';
import { CheckArea } from './check-area.tsx';
import type { BlockProps } from './types.ts';
import { useVisitorCheck } from './use-visitor-check.ts';

type Outcome<Problem> = { sent: true } | { problem: Problem };

export function useVisitorForm<Problem extends string>(
  frame: string,
  lang: Language,
  firstFieldId: string,
) {
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<Problem | undefined>(undefined);
  const [sent, setSent] = useState(false);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [engaged, setEngaged] = useState(false);
  const check = useVisitorCheck(frame, lang, engaged);
  const alert = useRef<HTMLParagraphElement>(null);
  const confirmation = useRef<HTMLDivElement>(null);
  const failedWith = useRef<string | undefined>(undefined);
  const refocus = useRef(false);

  useEffect(() => {
    if (problem) alert.current?.focus({ preventScroll: true });
  }, [problem]);

  useEffect(() => {
    if (sent) confirmation.current?.focus({ preventScroll: true });
  }, [sent]);

  useEffect(() => {
    if (sent || !refocus.current) return;
    refocus.current = false;
    document.getElementById(firstFieldId)?.focus();
  }, [sent, firstFieldId]);

  const secret = () => {
    const token = check.token();
    return sending || token === undefined ? undefined : token;
  };

  const deliver = async (snapshot: string, post: (id: string) => Promise<Outcome<Problem>>) => {
    const edited = failedWith.current !== undefined && failedWith.current !== snapshot;
    const attempt = edited ? crypto.randomUUID() : requestId;
    setRequestId(attempt);
    setProblem(undefined);
    setSending(true);
    const outcome = await post(attempt);
    setSending(false);
    check.renew();
    failedWith.current = 'sent' in outcome ? undefined : snapshot;
    if ('sent' in outcome) setSent(true);
    else setProblem(outcome.problem);
  };

  const again = (clear: () => void) => {
    clear();
    setProblem(undefined);
    setRequestId(crypto.randomUUID());
    failedWith.current = undefined;
    refocus.current = true;
    setSent(false);
  };

  return {
    sending,
    problem,
    setProblem,
    sent,
    engaged,
    setEngaged,
    check,
    alert,
    confirmation,
    secret,
    deliver,
    again,
  };
}

type VisitorForm<Problem extends string> = ReturnType<typeof useVisitorForm<Problem>>;

interface TailProps<Problem extends string> {
  lang: Language;
  form: VisitorForm<Problem>;
  message: string | undefined;
  children: ReactNode;
}

function FormTail<Problem extends string>({
  lang,
  form,
  message,
  children,
}: Readonly<TailProps<Problem>>) {
  const { slot, phase, retry } = form.check;
  return (
    <>
      {form.engaged ? (
        <CheckArea lang={lang} slot={slot} phase={phase} sending={form.sending} onRetry={retry} />
      ) : null}
      {message ? (
        <p className="mb-contact-problem" role="alert" tabIndex={-1} ref={form.alert}>
          {message}
        </p>
      ) : null}
      <div className="mb-actions">{children}</div>
    </>
  );
}

interface SentProps<Problem extends string> {
  form: VisitorForm<Problem>;
  title: string;
  text: string;
  another: string;
  onAnother: () => void;
}

function SentNotice<Problem extends string>({
  form,
  title,
  text,
  another,
  onAnother,
}: Readonly<SentProps<Problem>>) {
  if (!form.sent) return null;
  return (
    <div className="mb-contact-sent" role="status" tabIndex={-1} ref={form.confirmation}>
      <strong>{title}</strong>
      <p>{text}</p>
      <button type="button" className="mb-contact-again" onClick={onAnother}>
        {another}
      </button>
    </div>
  );
}

interface ShellProps<Problem extends string> {
  form: VisitorForm<Problem>;
  lang: Language;
  theme: BlockProps<'contact'>['site']['theme'];
  button: string | undefined;
  message: string | undefined;
  sent: { title: string; text: string; another: string; onAnother: () => void };
  onSubmit: (event: SyntheticEvent<HTMLFormElement>) => Promise<void>;
  children: ReactNode;
}

export function VisitorFormShell<Problem extends string>({
  form,
  lang,
  theme,
  button,
  message,
  sent,
  onSubmit,
  children,
}: Readonly<ShellProps<Problem>>) {
  return (
    <div className="mb-items mb-card mb-contact" data-style={theme.card}>
      <form
        noValidate
        hidden={form.sent}
        className="mb-contact-form"
        onFocus={() => {
          form.setEngaged(true);
        }}
        onSubmit={(event) => {
          void onSubmit(event);
        }}
      >
        {children}
        <FormTail lang={lang} form={form} message={message}>
          <ActionLink
            text={button}
            target={undefined}
            look={theme.button}
            theme={theme}
            submit
            disabled={form.check.phase !== 'ready' || form.sending}
          />
        </FormTail>
      </form>
      <SentNotice
        form={form}
        title={sent.title}
        text={sent.text}
        another={sent.another}
        onAnother={sent.onAnother}
      />
    </div>
  );
}
