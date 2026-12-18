import type { Locale } from '@marea/i18n';
import type { Site } from '@marea/schema';
import type { UploadImage } from './image-upload.ts';

export interface NavPanelProps {
  locale: Locale;
  site: Site;
  change: (operation: (site: Site) => Site, editing?: string) => boolean;
  onDone: () => void;
  announce: (message: string) => void;
  upload: UploadImage;
}
