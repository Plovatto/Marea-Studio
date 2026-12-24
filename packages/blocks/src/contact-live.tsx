import { contactSend, createTranslator, type Locale } from '@marea/i18n';
import {
  cleanAnswers,
  contactAnswersFit,
  invalidAnswers,
  type ContactAnswers,
} from '@marea/schema';
import { useState, type SyntheticEvent } from 'react';
import { FieldList } from './contact-fields.tsx';
import { submitContact, type ContactProblem } from './contact-submit.ts';
import type { BlockProps } from './types.ts';
import { useVisitorForm, VisitorFormShell } from './visitor-form.tsx';

const t = createTranslator(contactSend);

type ContactSection = BlockProps<'contact'>['section'];

interface ContactLiveProps {
  section: ContactSection;
  theme: BlockProps<'contact'>['site']['theme'];
  lang: Locale;
  frame: string;
}

type Problem = ContactProblem | 'tooLong';

const blankAnswers = (items: ContactSection['items']): ContactAnswers =>
  Object.fromEntries(items.map((item) => [item.id, '']));

export function ContactLive({ section, lang, frame, theme }: Readonly<ContactLiveProps>) {
  const { id, items, content } = section;
  const [values, setValues] = useState<ContactAnswers>(() => blankAnswers(items));
  const [invalid, setInvalid] = useState<readonly string[]>([]);
  const form = useVisitorForm<Problem>(frame, lang, `${id}-${items[0]?.id ?? ''}`);

  const submit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const secret = form.secret();
    if (secret === undefined) return;
    const wrong = invalidAnswers(items, values);
    setInvalid(wrong);
    if (wrong[0]) {
      document.getElementById(`${id}-${wrong[0]}`)?.focus();
      return;
    }
    const clean = cleanAnswers(items, values);
    if (clean && !contactAnswersFit(clean)) {
      form.setProblem('tooLong');
      return;
    }
    await form.deliver(JSON.stringify(values), (requestId) =>
      submitContact(frame, { fields: items, answers: values, requestId, token: secret }),
    );
  };

  return (
    <VisitorFormShell
      form={form}
      lang={lang}
      theme={theme}
      button={content.button}
      message={form.problem && t(lang, form.problem)}
      onSubmit={submit}
      sent={{
        title: t(lang, 'sentTitle'),
        text: t(lang, 'sent'),
        another: t(lang, 'another'),
        onAnother: () => {
          form.again(() => {
            setValues(blankAnswers(items));
            setInvalid([]);
          });
        },
      }}
    >
      <FieldList
        sectionId={id}
        items={items}
        live={{
          values,
          invalid,
          message: t(lang, 'invalidField'),
          disabled: form.sending,
          onChange: (field, value) => {
            setValues((before) => ({ ...before, [field]: value }));
          },
        }}
      />
    </VisitorFormShell>
  );
}
