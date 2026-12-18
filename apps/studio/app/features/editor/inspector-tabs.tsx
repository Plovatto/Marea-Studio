import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { tabAttributes, TabPanels } from './tab-parts.tsx';

interface InspectorTabsProps {
  label: string;
  header: ReactNode;
  tabs: readonly { id: string; label: string; content: ReactNode }[];
  selected: string;
  onSelect: (id: string) => void;
}

export function InspectorTabs({
  label,
  header,
  tabs,
  selected,
  onSelect,
}: Readonly<InspectorTabsProps>) {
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
      <div className="sticky -top-4 z-[3] -mx-4 -mt-4 mb-4 border-b border-line bg-panel/94 backdrop-blur-[8px]">
        {header}
        <div
          ref={list}
          role="tablist"
          aria-label={label}
          className="flex gap-0.5 overflow-x-auto px-2.5 [scrollbar-color:var(--marea-line-strong)_transparent] [scrollbar-width:thin]"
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
      </div>
      <TabPanels prefix={prefix} selected={selected} tabs={tabs} />
    </>
  );
}
