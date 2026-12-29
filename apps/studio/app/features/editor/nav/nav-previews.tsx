import type { NAV_LAYOUTS, NAV_STYLES } from '@marea/schema';

type Layout = (typeof NAV_LAYOUTS)[number];
type Style = (typeof NAV_STYLES)[number];

const BARS: Record<Layout, readonly [string, string, string]> = {
  classico: ['w-[22%]', 'mx-auto w-[38%]', 'w-[16%]'],
  esquerda: ['w-[22%]', 'mr-auto ml-1.5 w-[34%]', 'w-[16%]'],
  centro: ['w-[30%]', 'mx-auto w-[20%]', 'w-[22%]'],
  duas: ['mx-auto w-[30%]', 'hidden', 'hidden'],
};

const BAR_STYLES: Record<Style, string> = {
  vidro: 'bg-muted/25 backdrop-blur-xs',
  solido: 'bg-ink/85',
  transparente: 'border border-dashed border-line',
  flutuante: 'mx-2 rounded-full bg-surface shadow-sm',
  linha: 'border-b-2 border-muted',
  colorido: 'bg-action',
};

export function LayoutPreview({ layout }: Readonly<{ layout: Layout }>) {
  const [menu, middle, button] = BARS[layout];
  return (
    <span className="flex h-[30px] items-center gap-1 rounded-[7px] bg-canvas px-2">
      <span className={`block h-1.5 rounded-xs bg-muted ${menu}`} />
      <span className={`block h-[5px] rounded-xs bg-line ${middle}`} />
      <span className={`block h-[9px] rounded-[3px] bg-action ${button}`} />
    </span>
  );
}

export function StyleBarPreview({ style }: Readonly<{ style: Style }>) {
  return (
    <span className="flex h-10 items-start rounded-[7px] bg-linear-to-br from-canvas to-line pt-1.5">
      <span className={`block h-3 w-full ${BAR_STYLES[style]}`} />
    </span>
  );
}

export function SamplePreview({ sample }: Readonly<{ sample: string }>) {
  return (
    <span className="grid h-[34px] place-items-center rounded-[7px] bg-canvas text-[15px] font-bold">
      {sample}
    </span>
  );
}
