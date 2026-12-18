import { createTranslator, studio } from '@marea/i18n';
import { LIMITS, SOCIAL_HOSTS } from '@marea/schema';
import { NavText } from './nav-fields.tsx';
import { setSocial, type Network } from './nav-ops.ts';
import type { NavPanelProps } from './nav-props.ts';

const t = createTranslator(studio);

const NETWORKS: readonly { id: Network; name: string }[] = [
  { id: 'instagram', name: 'Instagram' },
  { id: 'whatsapp', name: 'WhatsApp' },
  { id: 'linkedin', name: 'LinkedIn' },
];

export function NavSocialFields({ locale, site, change, onDone }: Readonly<NavPanelProps>) {
  return (
    <div className="grid gap-3">
      {NETWORKS.map(({ id, name }) => {
        const current = site.nav.social.find((entry) => entry.network === id)?.url ?? '';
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
    </div>
  );
}
