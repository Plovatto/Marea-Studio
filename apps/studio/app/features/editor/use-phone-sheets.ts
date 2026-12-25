import { useCallback, useEffect, useState } from 'react';
import type { SheetId } from './phone-bars.tsx';
import { useSheetHistory } from './use-sheet-history.ts';

export type Overlay = SheetId | 'menu' | 'settings';
export type AddView = 'elements' | 'apps';

export function usePhoneSheets(compact: boolean, inspecting: boolean) {
  const [overlay, setOverlay] = useState<Overlay | null>(null);
  const [addView, setAddView] = useState<AddView>('elements');
  const [opener, setOpener] = useState<Element | null>(null);
  const history = useSheetHistory(() => {
    setOverlay(null);
  });
  const { enter, leave } = history;

  const show = useCallback(
    (next: Overlay) => {
      enter();
      if (overlay === null) setOpener(document.activeElement);
      setOverlay(next);
    },
    [enter, overlay],
  );

  const hide = useCallback(() => {
    leave();
    setOverlay(null);
  }, [leave]);

  useEffect(() => {
    if (overlay === 'settings' && !inspecting) hide();
  }, [overlay, inspecting, hide]);

  return {
    overlay,
    opener,
    addView,
    setAddView,
    show,
    hide,
    openSettings: () => {
      if (compact) show('settings');
    },
    openApps: (otherwise: () => void) => {
      if (!compact) {
        otherwise();
        return;
      }
      setAddView('apps');
      show('add');
    },
  };
}

export type PhoneSheets = ReturnType<typeof usePhoneSheets>;
