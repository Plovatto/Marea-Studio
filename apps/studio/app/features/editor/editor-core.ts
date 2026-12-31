import type { Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import type { RefObject } from 'react';
import type { AiUsage } from '../../components/ai-meter.tsx';
import type { UiTheme } from '../../lib/ui-theme.ts';
import type { Assist } from './assistant/index.ts';
import type { DeleteSite, Publication, Publish, Unpublish } from './publish/index.ts';
import type { Send, UploadImage } from './shared/index.ts';

export interface EditorProps {
  locale: Locale;
  name: string;
  site: Site;
  rev: number;
  send: Send;
  address: string;
  publication: Publication;
  aiUsage: AiUsage;
  aiKeyConnected: boolean;
  siteId: string;
  assist: Assist;
  publish: Publish;
  uiTheme: UiTheme | null;
  unpublish: Unpublish;
  deleteSite: DeleteSite;
  onDeleted: () => void;
  upload: UploadImage;
  imageRoot: string;
  imageOrigin: string;
}

export interface EditorCore {
  locale: Locale;
  site: Site;
  siteId: string;
  selectedId: string | null;
  change: (operation: (site: Site) => Site, editing?: string, joined?: boolean) => boolean;
  endEdit: () => void;
  cancelEdit: () => void;
  select: (id: string | null) => void;
  announce: (message: string) => void;
  flash: (message: string) => void;
  upload: UploadImage;
  frame: RefObject<HTMLDivElement | null>;
}
