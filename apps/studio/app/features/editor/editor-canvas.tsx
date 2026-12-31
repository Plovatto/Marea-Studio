import type { Language } from '@marea/schema';
import type { ReactNode } from 'react';
import { Canvas } from './canvas.tsx';
import type { EditorCore } from './editor-core.ts';
import type { PartRef } from './move/index.ts';
import { previewWidthOf, type Device } from './shared/index.ts';
import { TranslationPreview } from './lazy-panels.tsx';
import type { SettingsView } from './use-settings-view.ts';
import type { FreeView } from './use-free-view.ts';

interface EditorCanvasProps {
  core: EditorCore;
  previewing: Language | null;
  onBack: () => void;
  device: Device;
  viewport: number;
  compact: boolean;
  onZoom: (value: number) => void;
  settings: SettingsView;
  picked: PartRef | null;
  onPicked: (ref: PartRef | null) => void;
  free: FreeView['free'];
}

export function EditorCanvas({
  core,
  previewing,
  onBack,
  device,
  viewport,
  compact,
  onZoom,
  settings,
  picked,
  onPicked,
  free,
}: Readonly<EditorCanvasProps>): ReactNode {
  const { locale, site, selectedId, select, change, endEdit, cancelEdit, announce, flash, frame } =
    core;
  if (previewing) {
    return (
      <TranslationPreview
        locale={locale}
        site={site}
        language={previewing}
        width={previewWidthOf(compact, device, viewport)}
        onBack={onBack}
      />
    );
  }
  return (
    <Canvas
      locale={locale}
      site={site}
      selectedId={selectedId}
      onSelect={select}
      device={device}
      onZoom={onZoom}
      change={change}
      endEdit={endEdit}
      cancelEdit={cancelEdit}
      announce={announce}
      flash={flash}
      onTab={settings.openTab}
      onPick={settings.onPick}
      frame={frame}
      picked={picked}
      onPicked={onPicked}
      free={free}
      compact={compact}
    />
  );
}
