import { whatsappLink } from '@marea/schema/values';
import type { Language, WhatsappConfig } from '@marea/schema';
import { translate } from './labels.ts';
import { WHATSAPP_SHAPE } from './nav-social.tsx';

interface WhatsappButtonProps {
  config: WhatsappConfig;
  lang: Language;
}

export function WhatsappButton({ config, lang }: Readonly<WhatsappButtonProps>) {
  const href = whatsappLink(config);
  if (href === undefined) return null;
  return (
    <div className="mb-whatsapp" data-position={config.position}>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={translate(lang, 'whatsapp.open', { label: config.label })}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {WHATSAPP_SHAPE}
        </svg>
        <span>{config.label}</span>
      </a>
    </div>
  );
}
