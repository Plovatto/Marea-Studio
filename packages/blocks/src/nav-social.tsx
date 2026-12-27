import { parseUrl } from '@marea/schema/values';
import type { Site } from '@marea/schema';

type Link = Site['nav']['social'][number];

const NAMES = { instagram: 'Instagram', whatsapp: 'WhatsApp', linkedin: 'LinkedIn' } as const;

export const WHATSAPP_SHAPE = <path d="M4 20l1.3-3.9A8 8 0 1 1 8 18.8L4 20Z" />;

const SHAPES = {
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
    </>
  ),
  whatsapp: WHATSAPP_SHAPE,
  linkedin: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M8 11v5M8 8v.01M12 16v-5M12 13a2.5 2.5 0 0 1 5 0v3" />
    </>
  ),
} as const;

const safe = (url: string) => parseUrl(url)?.protocol === 'https:';

export function NavSocial({ links }: Readonly<{ links: readonly Link[] }>) {
  const shown = links.filter((link) => safe(link.url));
  if (shown.length === 0) return null;
  return (
    <span className="mb-nav-social">
      {shown.map((link) => (
        <a
          key={link.network}
          href={link.url}
          rel="noopener noreferrer"
          aria-label={NAMES[link.network]}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {SHAPES[link.network]}
          </svg>
        </a>
      ))}
    </span>
  );
}
