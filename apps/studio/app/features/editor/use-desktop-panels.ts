import {
  LEFT_PANEL,
  panelStyles,
  RIGHT_PANEL,
  usePanelOpen,
  usePanelWidth,
} from './shared/index.ts';

export function useDesktopPanels(inspecting: boolean) {
  const left = usePanelWidth(LEFT_PANEL);
  const right = usePanelWidth(RIGHT_PANEL);
  const panel = usePanelOpen();
  const sizes = panelStyles(
    { width: left.width, range: LEFT_PANEL },
    { width: right.width, range: RIGHT_PANEL },
    { left: panel.open, right: inspecting },
  );
  return { left, right, panel, sizes };
}

export type DesktopPanels = ReturnType<typeof useDesktopPanels>;
