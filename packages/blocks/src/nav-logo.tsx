import type { Site } from '@marea/schema';
import { useImageSrc } from './images.ts';

type Logo = Site['nav']['logo'];

const FILLED = {
  estrela: 'M12 2l2.9 6.9 7.1.6-5.4 4.7 1.7 7.3-6.3-3.7-6.3 3.7 1.7-7.3L2 9.5l7.1-.6z',
  folha: 'M20 4C11 4 5 9 5 17c0 1 .1 2 .3 3C13 20 20 14 20 4z',
  raio: 'M13 2L4 14h6l-1 8 9-12h-6z',
  circulo: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  losango: 'M12 2l9 10-9 10L3 12z',
} as const;

const WAVE = 'M2 13c2.5-4.5 5-4.5 7.5 0s5 4.5 7.5 0 3-3 5-3';

function Icon({ icon }: Readonly<{ icon: NonNullable<Logo['icon']> }>) {
  return (
    <svg className="mb-logo-icon" aria-hidden="true" viewBox="0 0 24 24">
      {icon === 'onda' ? (
        <path d={WAVE} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      ) : (
        <path d={FILLED[icon]} fill="currentColor" />
      )}
    </svg>
  );
}

function LogoImage({ imageKey, brand }: Readonly<{ imageKey: string; brand: string }>) {
  return <img className="mb-logo-img" src={useImageSrc(imageKey)} alt={brand} decoding="async" />;
}

export function NavLogo({ logo, brand }: Readonly<{ logo: Logo; brand: string }>) {
  return (
    <span className="mb-logo" data-font={logo.font} data-logo={logo.type}>
      {logo.type === 'icone' && logo.icon ? (
        <span className="mb-logo-mark">
          <Icon icon={logo.icon} />
        </span>
      ) : null}
      {logo.type === 'ponto' ? <span className="mb-logo-dot" aria-hidden="true" /> : null}
      {logo.type === 'imagem' && logo.imageKey ? (
        <LogoImage imageKey={logo.imageKey} brand={brand} />
      ) : (
        <span className="mb-brand-text">{brand}</span>
      )}
    </span>
  );
}
