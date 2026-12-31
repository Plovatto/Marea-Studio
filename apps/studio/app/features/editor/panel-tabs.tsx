import {
  Fragment,
  useId,
  useRef,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { TOOL_RAIL } from './shared/index.ts';
import { tabAttributes, TabPanels } from './shared/index.ts';

interface PanelTabsProps {
  label: string;
  closeLabel: string;
  tabs: readonly {
    id: string;
    label: string;
    hint: string;
    icon: ReactNode;
    content: ReactNode;
    end?: boolean;
  }[];
  selected: string;
  onSelect: (id: string) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  style: CSSProperties;
}

function nextIndex(key: string, index: number, total: number) {
  if (key === 'ArrowRight' || key === 'ArrowDown') return (index + 1) % total;
  if (key === 'ArrowLeft' || key === 'ArrowUp') return (index - 1 + total) % total;
  if (key === 'Home') return 0;
  return key === 'End' ? total - 1 : undefined;
}

export function PanelTabs({
  label,
  closeLabel,
  tabs,
  selected,
  onSelect,
  open,
  onOpenChange,
  style,
}: Readonly<PanelTabsProps>) {
  const prefix = useId();
  const list = useRef<HTMLDivElement>(null);
  const current = tabs.find((tab) => tab.id === selected);

  const move = (event: KeyboardEvent, index: number) => {
    const target = nextIndex(event.key, index, tabs.length);
    const tab = target === undefined ? undefined : tabs[target];
    if (target === undefined || !tab) return;
    event.preventDefault();
    onSelect(tab.id);
    onOpenChange(true);
    list.current?.querySelectorAll('button')[target]?.focus();
  };

  const choose = (id: string) => {
    if (id === selected && open) {
      onOpenChange(false);
      return;
    }
    onSelect(id);
    onOpenChange(true);
  };

  return (
    <>
      <div
        ref={list}
        role="tablist"
        aria-label={label}
        aria-orientation="vertical"
        style={{ width: TOOL_RAIL }}
        className="flex flex-none flex-col items-center gap-1 border-r border-line bg-surface px-[7px] py-3"
      >
        {tabs.map((tab, index) => (
          <Fragment key={tab.id}>
            {tab.end ? (
              <span aria-hidden="true" className="mt-auto mb-1 h-px w-9 flex-none bg-line" />
            ) : null}
            <button
              type="button"
              {...tabAttributes(prefix, tab.id, tab.id === selected && open, tab.id === selected)}
              onClick={() => {
                choose(tab.id);
              }}
              onKeyDown={(event) => {
                move(event, index);
              }}
              className="flex w-16 flex-col items-center gap-[5px] rounded-xl px-0.5 pt-[9px] pb-2 text-[11px] font-medium text-muted hover:bg-acbg hover:text-actx focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink focus-visible:outline-solid aria-selected:bg-acbg aria-selected:font-semibold aria-selected:text-actx"
            >
              <span aria-hidden="true">{tab.icon}</span>
              {tab.label}
            </button>
          </Fragment>
        ))}
      </div>
      <aside
        id="left-panel"
        data-editor-chrome
        hidden={!open}
        style={style}
        className="relative min-h-0 overflow-x-hidden overflow-y-auto border-r border-line bg-panel"
      >
        <div className="sticky top-0 z-[3] flex items-start justify-between gap-2.5 border-b border-line bg-panel/94 pt-4 pr-3.5 pb-3 pl-[18px] backdrop-blur-sm">
          <div>
            <h2 className="text-[17px] font-bold">{current?.label}</h2>
            <p className="mt-[3px] text-[12.5px] leading-[1.45] text-muted">{current?.hint}</p>
          </div>
          <button
            type="button"
            aria-label={closeLabel}
            title={closeLabel}
            onClick={() => {
              onOpenChange(false);
            }}
            className="grid size-8 flex-none place-items-center rounded-[9px] border border-line bg-surface text-text-2 hover:bg-s3 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink focus-visible:outline-solid"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="m15 6-6 6 6 6" />
            </svg>
          </button>
        </div>
        <div className="px-3.5 pt-3.5 pb-12">
          <TabPanels prefix={prefix} selected={selected} tabs={tabs} />
        </div>
      </aside>
    </>
  );
}
