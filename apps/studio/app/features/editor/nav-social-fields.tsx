import { createTranslator, studio } from '@marea/i18n';
import { LIMITS, SOCIAL_HOSTS } from '@marea/schema';
import { useRef } from 'react';
import { NavText } from './nav-fields.tsx';
import { setSocial, type Network } from './nav-ops.ts';
import type { NavPanelProps } from './nav-props.ts';

const t = createTranslator(studio);

const NETWORKS: readonly { id: Network; name: string }[] = [
  { id: 'instagram', name: 'Instagram' },
  { id: 'whatsapp', name: 'WhatsApp' },
  { id: 'linkedin', name: 'LinkedIn' },
];

function SocialField({
  locale,
  site,
  change,
  onDone,
  network,
}: Readonly<NavPanelProps & { network: { id: Network; name: string } }>) {
  const { id, name } = network;
  const rejected = useRef(false);
  const current = site.nav.social.find((entry) => entry.network === id)?.url ?? '';
  return (
    <NavText
      locale={locale}
      label={t(locale, 'navSocialUrl', { network: name })}
      value={current}
      editing={`nav.social.${id}`}
      min={0}
      max={LIMITS.url}
      update={(text) => (state) => {
        const next = setSocial(state, id, text);
        rejected.current = next === state;
        return next;
      }}
      check={(text) =>
        text.trim() !== current && rejected.current
          ? t(locale, 'errorSocialUrl', { hosts: SOCIAL_HOSTS[id].join(', ') })
          : undefined
      }
      change={change}
      onDone={onDone}
    />
  );
}

export function NavSocialFields(props: Readonly<NavPanelProps>) {
  return (
    <div className="grid gap-3">
      {NETWORKS.map((network) => (
        <SocialField key={network.id} {...props} network={network} />
      ))}
    </div>
  );
}
