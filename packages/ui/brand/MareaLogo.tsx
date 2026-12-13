import { useId } from 'react';

export function MareaLogo() {
  const id = useId();
  const mask = `${id}-moon`;
  const clip = `${id}-water`;
  return (
    <span className="inline-flex items-center gap-2 text-2xl">
      <svg viewBox="0 0 48 48" className="size-9 shrink-0" aria-hidden="true">
        <defs>
          <mask id={mask}>
            <rect x="-4" y="-4" width="56" height="56" fill="#fff" />
            <circle cx="36" cy="13" r="7" fill="#000" />
          </mask>
          <clipPath id={clip}>
            <circle cx="24" cy="25" r="11.5" />
          </clipPath>
        </defs>
        <circle
          cx="24"
          cy="25"
          r="17"
          fill="none"
          className="stroke-[#0D1F2B] dark:stroke-[#F2F6F6]"
          strokeWidth="4.5"
          mask={`url(#${mask})`}
        />
        <path
          clipPath={`url(#${clip})`}
          d="M0 26Q6 22 12 26T24 26T36 26T48 26V48H0Z"
          fill="#1A9CA6"
        />
        <circle cx="36" cy="13" r="4.3" fill="#F3C86E" />
      </svg>
      <span>
        <span className="font-display font-semibold tracking-[-0.025em]">marea</span>{' '}
        <span className="font-medium text-muted">studio</span>
      </span>
    </span>
  );
}
