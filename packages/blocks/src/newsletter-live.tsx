import { createTranslator, contactSend, newsletterSend, type Locale } from '@marea/i18n';
import { newsletterEmailSchema } from '@marea/schema';
import { useState, type SyntheticEvent } from 'react';
import { consentControlId, emailControlId, NewsletterFields } from './newsletter-fields.tsx';
import { submitNewsletter, type NewsletterProblem } from './newsletter-submit.ts';
import type { BlockProps } from './types.ts';
import { useVisitorForm, VisitorFormShell } from './visitor-form.tsx';

const tOwn = createTranslator(newsletterSend);

const tShared = createTranslator(contactSend);

const OWN_PROBLEMS = ['newsletter.unavailable', 'newsletter.stale', 'newsletter.full'] as const;

const isOwn = (problem: NewsletterProblem): problem is (typeof OWN_PROBLEMS)[number] =>
  OWN_PROBLEMS.some((own) => own === problem);

const say = (lang: Locale, problem: NewsletterProblem) =>
  isOwn(problem) ? tOwn(lang, problem) : tShared(lang, problem);

type NewsletterSection = BlockProps<'newsletter'>['section'];

interface NewsletterLiveProps {
  section: NewsletterSection;
  theme: BlockProps<'newsletter'>['site']['theme'];
  lang: Locale;
  frame: string;
}

export function NewsletterLive({ section, lang, frame, theme }: Readonly<NewsletterLiveProps>) {
  const { id, content } = section;
  const [email, setEmail] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [wrong, setWrong] = useState({ email: false, consent: false });
  const form = useVisitorForm<NewsletterProblem>(frame, lang, emailControlId(id));

  const submit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const secret = form.secret();
    if (secret === undefined) return;
    const clean = newsletterEmailSchema.safeParse(email);
    const problems = { email: !clean.success, consent: !agreed };
    setWrong(problems);
    if (problems.email || problems.consent) {
      const first = problems.email ? emailControlId(id) : consentControlId(id);
      document.getElementById(first)?.focus();
      return;
    }
    await form.deliver(JSON.stringify({ email, agreed }), (requestId) =>
      submitNewsletter(frame, {
        email,
        consent: content.consent,
        requestId,
        token: secret,
        lang,
      }),
    );
  };

  return (
    <VisitorFormShell
      form={form}
      lang={lang}
      theme={theme}
      button={content.button}
      message={form.problem && say(lang, form.problem)}
      onSubmit={submit}
      sent={{
        title: tOwn(lang, 'sentTitle'),
        text: tOwn(lang, 'sent'),
        another: tOwn(lang, 'another'),
        onAnother: () => {
          form.again(() => {
            setEmail('');
            setAgreed(false);
            setWrong({ email: false, consent: false });
          });
        },
      }}
    >
      <NewsletterFields
        sectionId={id}
        consent={content.consent}
        emailLabel={tOwn(lang, 'emailLabel')}
        live={{
          email,
          agreed,
          emailInvalid: wrong.email,
          consentInvalid: wrong.consent,
          disabled: form.sending,
          labels: {
            invalidEmail: tOwn(lang, 'invalidEmail'),
            consentMissing: tOwn(lang, 'consentMissing'),
          },
          onEmail: setEmail,
          onAgreed: setAgreed,
        }}
      />
    </VisitorFormShell>
  );
}
