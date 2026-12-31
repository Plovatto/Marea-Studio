import type { AnimationPart } from '@marea/schema';
import { useState } from 'react';

interface SectionView {
  sectionId: string;
  tab: string;
  part?: AnimationPart | undefined;
}

const keptTab = (current: SectionView, tab: string) =>
  current.tab === 'animation' ? 'animation' : tab;

const viewOf = (
  current: SectionView,
  sectionId: string,
  tab: string,
  part: AnimationPart | undefined,
): SectionView => ({
  sectionId,
  tab,
  part: part ?? (current.sectionId === sectionId ? current.part : undefined),
});

export function useSettingsView(selectedId: string | null, openSettings: () => void) {
  const [tabFor, setTabFor] = useState<SectionView>({ sectionId: '', tab: 'texts' });
  const sectionTab = tabFor.sectionId === selectedId ? tabFor.tab : 'texts';
  const motionPart = tabFor.sectionId === selectedId ? tabFor.part : undefined;

  const showTab = (sectionId: string, tab: string, part?: AnimationPart) => {
    setTabFor((current) => viewOf(current, sectionId, tab, part));
  };

  const openTab = (sectionId: string, tab: string, part?: AnimationPart) => {
    showTab(sectionId, tab, part);
    openSettings();
  };

  const onPick = (sectionId: string, tab: string, part?: AnimationPart) => {
    setTabFor((current) => viewOf(current, sectionId, keptTab(current, tab), part));
  };

  return { sectionTab, motionPart, showTab, openTab, onPick };
}

export type SettingsView = ReturnType<typeof useSettingsView>;
