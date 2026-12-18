import type { ReactNode } from 'react';

export const tabAttributes = (
  prefix: string,
  id: string,
  selected: boolean,
  focusable: boolean,
) => ({
  role: 'tab',
  id: `${prefix}-tab-${id}`,
  'aria-controls': `${prefix}-panel-${id}`,
  'aria-selected': selected,
  tabIndex: focusable ? 0 : -1,
});

export function TabPanels({
  prefix,
  selected,
  tabs,
}: Readonly<{
  prefix: string;
  selected: string;
  tabs: readonly { id: string; content: ReactNode }[];
}>) {
  return tabs.map((tab) => (
    <div
      key={tab.id}
      role="tabpanel"
      id={`${prefix}-panel-${tab.id}`}
      aria-labelledby={`${prefix}-tab-${tab.id}`}
      hidden={tab.id !== selected}
    >
      {tab.id === selected ? tab.content : null}
    </div>
  ));
}
