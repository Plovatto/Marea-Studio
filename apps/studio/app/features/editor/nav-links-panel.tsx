import { createTranslator, studio } from '@marea/i18n';
import { LIMITS, SOCIAL_HOSTS } from '@marea/schema';
import { Button } from '@marea/ui';
import { MoveButtons } from './move-buttons.tsx';
import { NavText, TargetSelect } from './nav-fields.tsx';
import {
  addNavLink,
  moveNavLink,
  removeNavLink,
  setNavLinkTarget,
  setNavLinkText,
  setSocial,
  type Network,
} from './nav-ops.ts';
import type { NavPanelProps } from './nav-props.ts';

const t = createTranslator(studio);

const NETWORKS: readonly { id: Network; name: string }[] = [
  { id: 'instagram', name: 'Instagram' },
  { id: 'whatsapp', name: 'WhatsApp' },
  { id: 'linkedin', name: 'LinkedIn' },
];

export function NavLinksPanel({ locale, site, change, onDone, announce }: Readonly<NavPanelProps>) {
  const { links, social } = site.nav;
  const atMaximum = links.length >= LIMITS.navLinks;

  const move = (index: number, to: number) => {
    change((current) => moveNavLink(current, index, to));
    const position = Math.min(Math.max(to, 0), links.length - 1);
    const link = links[index];
    if (link && position !== index) {
      announce(
        t(locale, 'navLinkMoved', { name: link.text, position: position + 1, total: links.length }),
      );
    }
  };

  return (
    <div className="grid content-start gap-4">
      {links.length === 0 ? <p className="text-sm">{t(locale, 'navNoLinks')}</p> : null}
      <ol className="grid gap-3">
        {links.map((link, index) => (
          <li
            key={index}
            aria-label={t(locale, 'navLinkNumber', { position: index + 1 })}
            className="grid gap-2 rounded-lg border border-line p-2"
          >
            <NavText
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
            <TargetSelect
              locale={locale}
              label={t(locale, 'navLinkTarget')}
              site={site}
              value={link.targetSectionId}
              onChange={(id) => {
                change((current) => setNavLinkTarget(current, index, id));
              }}
            />
            <div className="flex flex-wrap gap-1">
              <MoveButtons
                locale={locale}
                index={index}
                total={links.length}
                onMove={(to) => {
                  move(index, to);
                }}
              />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  change((current) => removeNavLink(current, index));
                  announce(t(locale, 'navLinkRemoved', { name: link.text }));
                }}
              >
                {t(locale, 'navRemoveLink')}
              </Button>
            </div>
          </li>
        ))}
      </ol>
      <Button
        variant="secondary"
        disabled={atMaximum}
        aria-describedby={atMaximum ? 'nav-link-limit' : undefined}
        onClick={() => {
          change((current) => addNavLink(current, t(locale, 'navNewLink')));
          announce(t(locale, 'navLinkAdded'));
        }}
      >
        {t(locale, 'navAddLink')}
      </Button>
      {atMaximum ? (
        <p id="nav-link-limit" className="text-sm">
          {t(locale, 'navLinkLimit', { max: LIMITS.navLinks })}
        </p>
      ) : null}
      <fieldset className="grid gap-3">
        <legend className="mb-2 font-semibold">{t(locale, 'navSocial')}</legend>
        {NETWORKS.map(({ id, name }) => {
          const current = social.find((entry) => entry.network === id)?.url ?? '';
          return (
            <NavText
              key={id}
              locale={locale}
              label={t(locale, 'navSocialUrl', { network: name })}
              value={current}
              editing={`nav.social.${id}`}
              min={0}
              max={LIMITS.url}
              update={(text) => (state) => setSocial(state, id, text)}
              check={(text) =>
                text.trim() !== current && setSocial(site, id, text) === site
                  ? t(locale, 'errorSocialUrl', { hosts: SOCIAL_HOSTS[id].join(', ') })
                  : undefined
              }
              change={change}
              onDone={onDone}
            />
          );
        })}
      </fieldset>
    </div>
  );
}
