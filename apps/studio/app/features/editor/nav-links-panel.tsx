import { createTranslator, studio } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { Chips } from '@marea/ui';
import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { Hint, NavText, PANEL } from './nav-fields.tsx';
import {
  addNavLink,
  moveNavLink,
  removeNavLink,
  setNavLinkTarget,
  setNavLinkText,
} from './nav-ops.ts';
import type { NavPanelProps } from './nav-props.ts';

const t = createTranslator(studio);

const ICON_BUTTON =
  'grid size-7 place-items-center rounded-[7px] hover:bg-s3 focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-40';

export function NavLinksPanel({ locale, site, change, onDone, announce }: Readonly<NavPanelProps>) {
  const { links } = site.nav;
  const atMaximum = links.length >= LIMITS.navLinks;
  const list = useRef<HTMLOListElement>(null);
  const add = useRef<HTMLButtonElement>(null);

  const focusAfterRemoval = (index: number) => {
    const inputs = list.current?.querySelectorAll('input') ?? [];
    const next = inputs[Math.min(index, inputs.length - 1)];
    (next ?? add.current)?.focus();
  };

  const remove = (index: number, name: string) => {
    const result = { changed: false };
    flushSync(() => {
      result.changed = change((current) => removeNavLink(current, index));
    });
    if (!result.changed) return;
    announce(t(locale, 'navLinkRemoved', { name }));
    focusAfterRemoval(index);
  };

  const raise = (index: number, name: string) => {
    const result = { changed: false };
    flushSync(() => {
      result.changed = change((current) => moveNavLink(current, index, index - 1));
    });
    if (!result.changed) return;
    announce(t(locale, 'navLinkMoved', { name, position: index, total: links.length }));
    list.current?.querySelectorAll('input')[index - 1]?.focus();
  };

  return (
    <div className={PANEL}>
      <Hint>{t(locale, 'navLinksIntro')}</Hint>
      {links.length === 0 ? <p className="text-sm">{t(locale, 'navNoLinks')}</p> : null}
      <ol ref={list} className="grid gap-4">
        {links.map((link, index) => (
          <li
            key={index}
            aria-label={t(locale, 'navLinkNumber', { position: index + 1 })}
            className="grid gap-2 rounded-[13px] border border-line bg-surface p-3"
          >
            <div className="flex items-center gap-1.5">
              <NavText
                bare
                locale={locale}
                label={t(locale, 'navLinkText')}
                value={link.text}
                editing={`nav.link.${String(index)}`}
                min={1}
                max={LIMITS.buttonText}
                update={(text) => (current) => setNavLinkText(current, index, text)}
                change={change}
                onDone={onDone}
              />
              <button
                type="button"
                disabled={index === 0}
                aria-label={t(locale, 'navMoveUp')}
                onClick={() => {
                  raise(index, link.text);
                }}
                className={ICON_BUTTON}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="m6 15 6-6 6 6" />
                </svg>
              </button>
              <button
                type="button"
                aria-label={t(locale, 'navRemoveLink')}
                onClick={() => {
                  remove(index, link.text);
                }}
                className={`${ICON_BUTTON} text-er`}
              >
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                </svg>
              </button>
            </div>
            <Chips
              label={t(locale, 'navLinkTarget')}
              value={link.targetSectionId}
              options={site.sections
                .filter((section) => !section.hidden || section.id === link.targetSectionId)
                .map((section) => ({ value: section.id, label: section.name }))}
              onChange={(id) => {
                change((current) => setNavLinkTarget(current, index, id));
              }}
            />
          </li>
        ))}
      </ol>
      <button
        ref={add}
        type="button"
        disabled={atMaximum}
        aria-describedby={atMaximum ? 'nav-link-limit' : undefined}
        onClick={() => {
          if (change((current) => addNavLink(current, t(locale, 'navNewLink')))) {
            announce(t(locale, 'navLinkAdded'));
          }
        }}
        className="h-[38px] rounded-[10px] border-[1.5px] border-dashed border-line-strong text-[12.5px] font-semibold text-actx hover:bg-s3 focus-visible:outline-2 focus-visible:outline-ink disabled:opacity-50"
      >
        <span aria-hidden="true">+ </span>
        {t(locale, 'navAddLink')}
      </button>
      {atMaximum ? (
        <p id="nav-link-limit" className="text-sm">
          {t(locale, 'navLinkLimit', { max: LIMITS.navLinks })}
        </p>
      ) : null}
    </div>
  );
}
