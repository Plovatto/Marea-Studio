import { createSiteTranslator, testimonialFormTextFrom, type Locale } from '@marea/i18n';
import { plainText, testimonialFieldsSchema, type TestimonialError } from '@marea/schema';
import { useState, type SyntheticEvent } from 'react';
import {
  codePoints,
  controlId,
  LIMIT_OF,
  TestimonialFields,
  type TestimonialTexts,
  type TestimonialValues,
  type Wrong,
} from './testimonial-fields.tsx';
import { submitTestimonial, type TestimonialProblem } from './testimonial-submit.ts';
import type { BlockProps } from './types.ts';
import { useVisitorForm, VisitorFormShell } from './visitor-form.tsx';

const tOwn = createSiteTranslator('testimonialSend');

const tShared = createSiteTranslator('contactSend');

const OWN_PROBLEMS = [
  'testimonial.unavailable',
  'testimonial.stale',
  'testimonial.full',
] as const satisfies readonly TestimonialError[];

const isOwn = (problem: TestimonialProblem): problem is (typeof OWN_PROBLEMS)[number] =>
  OWN_PROBLEMS.some((own) => own === problem);

const sayProblem = (lang: Locale, problem: TestimonialProblem) =>
  isOwn(problem) ? tOwn(lang, problem) : tShared(lang, problem);

export const textsOf = (lang: Locale): TestimonialTexts => ({
  nameLabel: tOwn(lang, 'nameLabel'),
  roleLabel: tOwn(lang, 'roleLabel'),
  textLabel: tOwn(lang, 'textLabel'),
  legend: tOwn(lang, 'permissionLegend'),
  showName: tOwn(lang, 'showName'),
  hideName: tOwn(lang, 'hideName'),
});

const EMPTY: TestimonialValues = { author: '', role: '', text: '', choice: null };

const FIELD_ORDER = ['author', 'role', 'text', 'choice'] as const;

const cleaned = (values: TestimonialValues) => ({
  author: plainText(values.author, false),
  role: plainText(values.role, false),
  text: plainText(values.text, true),
});

function problemsOf(values: TestimonialValues, lang: Locale): Wrong {
  const fields = cleaned(values);
  const parsed = testimonialFieldsSchema.safeParse(fields);
  const failed = new Set(parsed.success ? [] : parsed.error.issues.map((issue) => issue.path[0]));
  const say = (
    field: keyof typeof LIMIT_OF,
    missing: 'nameMissing' | 'textMissing' | undefined,
  ) => {
    if (!failed.has(field)) return undefined;
    const over = codePoints(fields[field].trim()) > LIMIT_OF[field];
    return over || missing === undefined
      ? tOwn(lang, 'tooLong', { max: LIMIT_OF[field] })
      : tOwn(lang, missing);
  };
  const found = {
    author: say('author', 'nameMissing'),
    role: say('role', undefined),
    text: say('text', 'textMissing'),
    choice: values.choice === null ? tOwn(lang, 'permissionMissing') : undefined,
  };
  return Object.fromEntries(Object.entries(found).filter(([, message]) => message !== undefined));
}

const sentNotice = (lang: Locale, onAnother: () => void) => ({
  onAnother,
  another: tOwn(lang, 'another'),
  text: tOwn(lang, 'sent'),
  title: tOwn(lang, 'sentTitle'),
});

type Section = BlockProps<'testimonials'>['section'];

interface LiveProps {
  section: Section;
  theme: BlockProps<'testimonials'>['site']['theme'];
  lang: Locale;
  frame: string;
}

export function TestimonialLive({ section, lang, frame, theme }: Readonly<LiveProps>) {
  const { id } = section;
  const [values, setValues] = useState(EMPTY);
  const [wrong, setWrong] = useState<Wrong>({});
  const form = useVisitorForm<TestimonialProblem>(frame, lang, controlId(id, 'author'));
  const texts = textsOf(lang);

  const submit = async (event: SyntheticEvent<HTMLFormElement>) => {
    event.preventDefault();
    const secret = form.secret();
    if (secret === undefined) return;
    const problems = problemsOf(values, lang);
    setWrong(problems);
    const first = FIELD_ORDER.find((field) => problems[field] !== undefined);
    const parsed = testimonialFieldsSchema.safeParse(cleaned(values));
    if (first !== undefined || !parsed.success) {
      if (first !== undefined) document.getElementById(controlId(id, first))?.focus();
      return;
    }
    await form.deliver(JSON.stringify(values), (requestId) =>
      submitTestimonial(frame, {
        ...parsed.data,
        showName: values.choice === 'show',
        formText: testimonialFormTextFrom((key) => tOwn(lang, key)),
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
      button={tOwn(lang, 'button')}
      message={form.problem && sayProblem(lang, form.problem)}
      onSubmit={submit}
      sent={sentNotice(lang, () => {
        form.again(() => {
          setValues(EMPTY);
          setWrong({});
        });
      })}
    >
      <TestimonialFields
        sectionId={id}
        texts={texts}
        live={{
          values,
          wrong,
          disabled: form.sending,
          onChange: (patch) => {
            setValues((current) => ({ ...current, ...patch }));
          },
        }}
      />
    </VisitorFormShell>
  );
}
