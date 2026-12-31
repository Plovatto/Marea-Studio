import { assistant, createTranslator } from '@marea/i18n';
import type { OwnCatalog } from './appearance/index.ts';
import type { EditorCore } from './editor-core.ts';
import { removeCustomStyle } from './shared/index.ts';

const tAssistant = createTranslator(assistant);

export function ownCatalog(
  { locale, change, announce, flash }: EditorCore,
  ai: OwnCatalog['ai'],
  keyConnected: boolean,
): OwnCatalog {
  return {
    ai,
    keyConnected,
    onRemove: (kind, id) => {
      if (!change((current) => removeCustomStyle(current, kind, id))) return;
      const removed = tAssistant(locale, 'removedOwn');
      flash(removed);
      announce(removed);
    },
  };
}
