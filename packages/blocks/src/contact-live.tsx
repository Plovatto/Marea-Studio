import { contactSend, createTranslator, type Locale } from '@marea/i18n';
import { invalidAnswers, type ContactAnswers } from '@marea/schema';
import { useEffect, useRef, useState, type SyntheticEvent } from 'react';
import { ActionLink } from './action-link.tsx';
import { CheckArea } from './check-area.tsx';
import { FieldList } from './contact-fields.tsx';
import { submitContact, type ContactProblem } from './contact-submit.ts';
import type { BlockProps } from './types.ts';
import { useVisitorCheck } from './use-visitor-check.ts';

const t = createTranslator(contactSend);

type ContactSection = BlockProps<'contact'>['section'];

interface ContactLiveProps {
  section: ContactSection;
  theme: BlockProps<'contact'>['site']['theme'];
  lang: Locale;
  frame: string;
}

const blankAnswers = (items: ContactSection['items']): ContactAnswers =>
  Object.fromEntries(items.map((item) => [item.id, '']));

export function ContactLive({ section, lang, frame, theme }: Readonly<ContactLiveProps>) {
  const { id, items, content } = section;
  const [values, setValues] = useState<ContactAnswers>(() => blankAnswers(items));
  const [invalid, setInvalid] = useState<readonly string[]>([]);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<ContactProblem | undefined>(undefined);
  const [sent, setSent] = useState(false);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [engaged, setEngaged] = useState(false);
  const { slot, phase, token, renew, retry } = useVisitorCheck(frame, lang, engaged);
  const alert = useRef<HTMLParagraphElement>(null);
  const confirmation = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (problem) alert.current?.focus({ preventScroll: true });
  }, [problem]);

  useEffect(() => {
    if (sent) confirmation.current?.focus({ preventScroll: true });
  }, [sent]);

  const submit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const secret = token();
    if (sending || secret === undefined) return;
    const wrong = invalidAnswers(items, values);
    setInvalid(wrong);
    if (wrong[0]) {
      document.getElementById(`${id}-${wrong[0]}`)?.focus();
      return;
    }
    setProblem(undefined);
    setSending(true);
    const outcome = await submitContact(frame, {
      fields: items,
      answers: values,
      requestId,
      token: secret,
    });
    setSending(false);
    renew();
    if ('sent' in outcome) setSent(true);
    else setProblem(outcome.problem);
  };

  const again = () => {
    setValues(blankAnswers(items));
    setInvalid([]);
    setProblem(undefined);
    setRequestId(crypto.randomUUID());
    setSent(false);
  };

  return (
    <div className="mb-items mb-card mb-contact" data-style={theme.card}>
      <form
        noValidate
        hidden={sent}
        className="mb-contact-form"
        onFocus={() => {
          setEngaged(true);
        }}
        onSubmit={(event) => {
          void submit(event);
        }}
      >
        <FieldList
          sectionId={id}
          items={items}
          live={{
            values,
            invalid,
            message: t(lang, 'invalidField'),
            disabled: sending,
            onChange: (field, value) => {
              setValues((before) => ({ ...before, [field]: value }));
            },
          }}
        />
        {engaged ? (
          <CheckArea lang={lang} slot={slot} phase={phase} sending={sending} onRetry={retry} />
        ) : null}
        {problem ? (
          <p className="mb-contact-problem" role="alert" tabIndex={-1} ref={alert}>
            {t(lang, problem)}
          </p>
        ) : null}
        <div className="mb-actions">
          <ActionLink
            text={content.button}
            target={undefined}
            look={theme.button}
            theme={theme}
            submit
            disabled={phase !== 'ready' || sending}
          />
        </div>
      </form>
      {sent ? (
        <div className="mb-contact-sent" role="status" tabIndex={-1} ref={confirmation}>
          <strong>{t(lang, 'sentTitle')}</strong>
          <p>{t(lang, 'sent')}</p>
          <button type="button" className="mb-contact-again" onClick={again}>
            {t(lang, 'another')}
          </button>
        </div>
      ) : null}
    </div>
  );
}
