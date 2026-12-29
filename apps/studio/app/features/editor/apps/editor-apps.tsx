import {
  disableApp,
  enableApp,
  enableSiteWide,
  setBookingConfig,
  setContactFormConfig,
  setLocationConfig,
  setPlansConfig,
  setSiteWideConfig,
} from '@marea/apps-kit';
import type { Locale } from '@marea/i18n';
import {
  APP_SECTION_TYPES,
  isHostedApp,
  isSiteWideApp,
  type AppId,
  type Site,
} from '@marea/schema';
import type { ComponentProps } from 'react';
import { createSection, newSectionId } from '../../../lib/sections.ts';
import { AppsPanel } from './apps-panel.tsx';
import { appDefaults } from '../booking/index.ts';
import type { Change } from '../move/index.ts';
import { whatsappTexts } from './whatsapp-panel.tsx';

interface EditorAppsProps {
  locale: Locale;
  site: Site;
  siteId: string;
  published: boolean;
  open: AppId | null;
  onOpenChange: (app: AppId | null) => void;
  change: Change;
  endEdit: () => void;
  translation: ComponentProps<typeof AppsPanel>['translation'];
}

export function EditorApps({
  locale,
  site,
  siteId,
  published,
  open,
  onOpenChange,
  change,
  endEdit,
  translation,
}: Readonly<EditorAppsProps>) {
  return (
    <AppsPanel
      open={open}
      onOpenChange={onOpenChange}
      locale={locale}
      site={site}
      siteId={siteId}
      published={published}
      onEnable={(app) => {
        const section = createSection(
          APP_SECTION_TYPES[isHostedApp(app) ? app : 'plans'],
          newSectionId(),
          site.i18n.main,
        );
        change((current) =>
          isSiteWideApp(app)
            ? enableSiteWide(current, app, whatsappTexts(current.i18n.main))
            : enableApp(current, app, section, appDefaults(current.i18n.main)),
        );
      }}
      onDisable={(app) => {
        change((current) => disableApp(current, app));
      }}
      onPlansChange={(settings) => {
        change((current) => setPlansConfig(current, settings));
      }}
      onContactFormChange={(settings) => {
        change((current) => setContactFormConfig(current, settings));
      }}
      onBookingChange={(settings, editing) => {
        change((current) => setBookingConfig(current, settings), editing);
      }}
      onLocationChange={(settings, editing) => {
        change((current) => setLocationConfig(current, settings), editing);
      }}
      onSiteWideChange={(app, config, editing) => {
        change((current) => setSiteWideConfig(current, app, config), editing);
      }}
      onEditDone={endEdit}
      translation={translation}
    />
  );
}
