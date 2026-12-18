import { createTranslator, studio, type Locale } from '@marea/i18n';
import type { ReactNode } from 'react';
import type { Box } from './use-part-box.ts';

const t = createTranslator(studio);

const BELOW_LIMIT = 52;

interface PartBarProps {
  locale: Locale;
  box: Box;
  name: string;
  onEdit: () => void;
  onRemove: (() => void) | undefined;
}

interface BarButtonProps {
  label: string;
  title?: string;
  shortcut: string;
  danger?: boolean;
  onClick: () => void;
  children: ReactNode;
}

function BarButton({
  label,
  title,
  shortcut,
  danger,
  onClick,
  children,
}: Readonly<BarButtonProps>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={title}
      aria-keyshortcuts={shortcut}
      onClick={onClick}
      className={`inline-flex h-[30px] items-center justify-center rounded-lg border-0 bg-transparent text-xs focus-visible:outline-2 focus-visible:outline-white ${danger ? 'w-[30px] text-[13px] text-[#ff9b95]' : 'px-2.5 font-medium text-white'}`}
    >
      {children}
    </button>
  );
}

export function PartBar({ locale, box, name, onEdit, onRemove }: Readonly<PartBarProps>) {
  const below = box.top < BELOW_LIMIT;
  const remove = t(locale, 'partRemove');
  return (
    <div
      role="toolbar"
      aria-label={t(locale, 'partBar', { part: name })}
      data-edit-ui
      style={{
        left: box.left + box.width / 2,
        top: below ? box.top + box.height : box.top,
        transform: `translate(-50%, ${below ? '8px' : 'calc(-100% - 8px)'})`,
      }}
      className="absolute z-[14] flex gap-0.5 rounded-[11px] bg-[#1b1a1f] p-1 font-[Figtree,sans-serif] whitespace-nowrap shadow-[0_10px_24px_rgba(0,0,0,0.3)]"
    >
      <BarButton label={t(locale, 'partEdit')} shortcut="Enter F2" onClick={onEdit}>
        {t(locale, 'partEdit')}
      </BarButton>
      {onRemove ? (
        <BarButton
          label={t(locale, 'partRemoveNamed', { part: name })}
          title={remove}
          shortcut="Delete"
          danger
          onClick={onRemove}
        >
          <span aria-hidden="true">✕</span>
        </BarButton>
      ) : null}
    </div>
  );
}
