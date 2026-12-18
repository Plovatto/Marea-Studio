import { renderSite } from '@marea/blocks';
import type { Site } from '@marea/schema';
import { useEffect, useRef, type MouseEvent } from 'react';

interface CanvasProps {
  site: Site;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  width?: number | undefined;
}

export function Canvas({ site, selectedId, onSelect, width }: Readonly<CanvasProps>) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    for (const section of root.current?.querySelectorAll('section.mb-section') ?? []) {
      section.toggleAttribute('data-selected', section.id === selectedId);
    }
  });

  const pick = (event: MouseEvent) => {
    event.preventDefault();
    const id = (event.target as Element).closest('section.mb-section')?.id ?? null;
    onSelect(id === selectedId ? null : id);
  };

  return (
    <div
      ref={root}
      data-testid="canvas"
      role="presentation"
      onClickCapture={pick}
      className="min-h-0 overflow-auto [&_[data-selected]]:-outline-offset-4 [&_[data-selected]]:outline-4 [&_[data-selected]]:outline-action [&_[data-selected]]:outline-solid"
    >
      <div data-testid="frame" className="mx-auto max-w-full" style={{ width }}>
        {renderSite(site, site.i18n.main)}
      </div>
    </div>
  );
}
