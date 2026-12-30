import {
  addApprovedTestimonials,
  approvedTestimonialsAnswer,
  isTestimonialAdded,
  type ApprovedTestimonial,
} from '@marea/apps-kit';
import { createTranslator, testimonials as testimonialsCatalog, type Locale } from '@marea/i18n';
import { LIMITS, type Language } from '@marea/schema';
import { Button } from '@marea/ui';
import { useEffect, useId, useRef, useState } from 'react';
import type { Section } from '../../../lib/sections.ts';
import type { Change } from '../move/index.ts';

const t = createTranslator(testimonialsCatalog);

export interface ApprovedSource {
  siteId: string;
  language: Language;
}

type Phase =
  | { name: 'closed' }
  | { name: 'loading' }
  | { name: 'failed' }
  | { name: 'ready'; list: readonly ApprovedTestimonial[]; more: boolean };

interface ApprovedProps {
  locale: Locale;
  source: ApprovedSource;
  section: Section;
  change: Change;
  announce: (message: string) => void;
}

async function loadApproved(siteId: string, added: readonly string[]) {
  try {
    const response = await fetch(
      `/editar/${siteId}/depoimentos?ja=${encodeURIComponent(added.join(','))}`,
      { headers: { accept: 'application/json' } },
    );
    const body = approvedTestimonialsAnswer.safeParse(await response.json());
    return response.ok && body.success ? body.data : undefined;
  } catch {
    return undefined;
  }
}

export function ApprovedTestimonials({
  locale,
  source,
  section,
  change,
  announce,
}: Readonly<ApprovedProps>) {
  const [phase, setPhase] = useState<Phase>({ name: 'closed' });
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const trigger = useRef<HTMLButtonElement>(null);
  const request = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const alert = useRef<HTMLParagraphElement>(null);
  const titleId = useId();
  const room = LIMITS.testimonials - section.items.length;

  useEffect(() => {
    if (phase.name === 'ready') heading.current?.focus();
    if (phase.name === 'failed') alert.current?.focus();
  }, [phase.name]);

  const open = async () => {
    setChosen(new Set());
    setPhase({ name: 'loading' });
    const turn = ++request.current;
    const answer = await loadApproved(
      source.siteId,
      section.items.map((item) => item.id),
    );
    if (turn !== request.current) return;
    setPhase(
      answer ? { name: 'ready', list: answer.testimonials, more: answer.more } : { name: 'failed' },
    );
  };

  const close = () => {
    request.current += 1;
    setPhase({ name: 'closed' });
    queueMicrotask(() => trigger.current?.focus());
  };

  const add = (list: readonly ApprovedTestimonial[]) => {
    const picked = list.filter((entry) => chosen.has(entry.id));
    change((site) =>
      addApprovedTestimonials(site, section.id, picked, t(source.language, 'anonymous')),
    );
    announce(t(locale, 'added', { count: picked.length }));
    close();
  };

  const toggle = (id: string) => {
    setChosen((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  };

  return (
    <div className="grid gap-2">
      <Button
        ref={trigger}
        variant="secondary"
        aria-expanded={phase.name !== 'closed'}
        onClick={() => {
          if (phase.name === 'closed' || phase.name === 'failed') void open();
          else close();
        }}
      >
        {t(locale, 'addApproved')}
      </Button>
      {phase.name === 'loading' ? <p role="status">{t(locale, 'loading')}</p> : null}
      {phase.name === 'failed' ? (
        <p role="alert" tabIndex={-1} ref={alert} className="text-sm">
          {t(locale, 'loadFailed')}
        </p>
      ) : null}
      {phase.name === 'ready' ? (
        <ReadyList
          locale={locale}
          titleId={titleId}
          heading={heading}
          list={phase.list.filter((entry) => !isTestimonialAdded(section.items, entry.id))}
          more={phase.more}
          chosen={chosen}
          room={room}
          onToggle={toggle}
          onAdd={add}
          onClose={close}
        />
      ) : null}
    </div>
  );
}

interface ReadyProps {
  locale: Locale;
  titleId: string;
  heading: React.RefObject<HTMLHeadingElement | null>;
  list: readonly ApprovedTestimonial[];
  more: boolean;
  chosen: ReadonlySet<string>;
  room: number;
  onToggle: (id: string) => void;
  onAdd: (list: readonly ApprovedTestimonial[]) => void;
  onClose: () => void;
}

function ReadyList({
  locale,
  titleId,
  heading,
  list,
  more,
  chosen,
  room,
  onToggle,
  onAdd,
  onClose,
}: Readonly<ReadyProps>) {
  const full = room <= 0;
  return (
    <section aria-labelledby={titleId} className="grid gap-2 rounded-lg border border-line p-2">
      <h4 id={titleId} tabIndex={-1} ref={heading} className="font-semibold">
        {t(locale, 'pickerTitle')}
      </h4>
      {full ? <p>{t(locale, 'full', { max: LIMITS.testimonials })}</p> : null}
      {!full && list.length === 0 ? <p>{t(locale, 'empty')}</p> : null}
      {!full && list.length > 0 ? <p>{t(locale, 'room', { count: room })}</p> : null}
      {!full && more ? <p>{t(locale, 'more')}</p> : null}
      {full ? null : (
        <ul className="grid gap-1">
          {list.map((entry) => (
            <li key={entry.id}>
              <label className="flex min-h-11 items-start gap-2 py-1">
                <input
                  type="checkbox"
                  className="mt-1 size-5 shrink-0"
                  checked={chosen.has(entry.id)}
                  disabled={!chosen.has(entry.id) && chosen.size >= room}
                  onChange={() => {
                    onToggle(entry.id);
                  }}
                />
                <span className="min-w-0 wrap-anywhere">
                  <span className="block">{entry.text}</span>
                  <span className="block font-semibold">
                    {entry.author}
                    {entry.role === '' ? '' : `, ${entry.role}`}
                  </span>
                  <span className="block text-muted">
                    {t(locale, entry.showName ? 'nameShown' : 'nameHidden')}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        {full ? null : (
          <Button
            disabled={chosen.size === 0}
            onClick={() => {
              onAdd(list);
            }}
          >
            {t(locale, 'addChosen')}
          </Button>
        )}
        <Button variant="secondary" onClick={onClose}>
          {t(locale, 'close')}
        </Button>
      </div>
    </section>
  );
}
