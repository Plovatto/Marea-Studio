import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { tabAttributes, TabPanels } from './tab-parts.tsx';

interface InspectorTabsProps {
  label: string;
  tabs: readonly { id: string; label: string; content: ReactNode }[];
  selected: string;
  onSelect: (id: string) => void;
}

export function InspectorTabs({ label, tabs, selected, onSelect }: Readonly<InspectorTabsProps>) {
  const prefix = useId();
  const list = useRef<HTMLDivElement>(null);

  const move = (event: KeyboardEvent, index: number) => {
    const delta = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    const target = delta === undefined ? undefined : (index + delta + tabs.length) % tabs.length;
    const tab = target === undefined ? undefined : tabs[target];
    if (target === undefined || !tab) return;
    event.preventDefault();
    onSelect(tab.id);
    list.current?.querySelectorAll('button')[target]?.focus();
  };

  return (
    <>
      <div
        ref={list}
        role="tablist"
        aria-label={label}
        className="-mx-4 mb-4 flex gap-0.5 overflow-x-auto border-b border-line px-2.5"
      >
        {tabs.map((tab, index) => (
          <button
            key={tab.id}
            type="button"
            {...tabAttributes(prefix, tab.id, tab.id === selected, tab.id === selected)}
            onClick={() => {
              onSelect(tab.id);
            }}
            onKeyDown={(event) => {
              move(event, index);
            }}
            className="h-9 flex-none border-b-2 border-transparent px-[11px] text-[12.5px] font-medium whitespace-nowrap text-muted focus-visible:outline-2 focus-visible:outline-ink aria-selected:border-[#0e6e78] aria-selected:font-bold aria-selected:text-ink"
          >
            {tab.label}
          </button>
        ))}
      </div>
      <TabPanels prefix={prefix} selected={selected} tabs={tabs} />
    </>
  );
}
