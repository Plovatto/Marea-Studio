export interface SheetAction {
  id: string;
  label: string;
  onClick: () => void;
  danger?: boolean;
}

interface ItemActionsProps {
  label: string;
  actions: readonly SheetAction[];
}

export function ItemActions({ label, actions }: Readonly<ItemActionsProps>) {
  if (actions.length === 0) return null;
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5 px-3 pt-1.5 pb-2">
      {actions.map((action) => (
        <button
          key={action.id}
          type="button"
          data-action={action.id}
          onClick={action.onClick}
          className={`min-h-11 min-w-11 rounded-[11px] border px-3 text-sm font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink ${action.danger ? 'border-er text-er' : 'border-line bg-surface'}`}
        >
          {action.label}
        </button>
      ))}
    </div>
  );
}
