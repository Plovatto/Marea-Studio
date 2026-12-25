import type { AppId } from '@marea/schema';
import { APP_ICONS } from './app-icons.tsx';

interface AppCard {
  app: AppId;
  name: string;
  summary: string;
  enabled: boolean;
  state: string;
  openLabel: string;
}

interface AppCardsProps {
  cards: readonly AppCard[];
  onOpen: (app: AppId) => void;
}

export function AppCards({ cards, onOpen }: Readonly<AppCardsProps>) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-2 text-sm">
      {cards.map((card) => (
        <li key={card.app} className="grid">
          <button
            type="button"
            aria-label={card.openLabel}
            onClick={() => {
              onOpen(card.app);
            }}
            className={`flex min-h-32 w-full flex-col items-start gap-1.5 rounded-[14px] border bg-surface p-3 text-left transition hover:-translate-y-px hover:border-actx focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink focus-visible:outline-solid ${card.enabled ? 'border-action/45' : 'border-line'}`}
          >
            <span className="flex w-full items-start justify-between">
              <span
                aria-hidden="true"
                className={`grid size-10 place-items-center rounded-xl ${card.enabled ? 'bg-acbg text-actx' : 'bg-s2 text-muted'}`}
              >
                {APP_ICONS[card.app]}
              </span>
              <span
                className={`rounded-full px-2 py-[3px] text-[11px] font-semibold ${card.enabled ? 'bg-acbg text-actx' : 'bg-s2 text-muted'}`}
              >
                {card.state}
              </span>
            </span>
            <span className="text-[13.5px] leading-tight font-semibold">{card.name}</span>
            <span className="text-xs leading-[1.4] text-muted">{card.summary}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
