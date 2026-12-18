import { createTranslator, studio } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { useState } from 'react';
import { InspectorTabs } from './inspector-tabs.tsx';
import { NavText, PANEL, textAt } from './nav-fields.tsx';
import { NavLinksPanel } from './nav-links-panel.tsx';
import { NavLogoPanel } from './nav-logo-panel.tsx';
import { NavLookPanel } from './nav-look-panel.tsx';
import { NavNoticePanel } from './nav-notice-panel.tsx';
import type { NavPanelProps } from './nav-props.ts';

const t = createTranslator(studio);

function NavTextsPanel({ locale, site, change, onDone }: Readonly<NavPanelProps>) {
  const { brand, button } = site.nav;
  return (
    <div className={PANEL}>
      <NavText
        locale={locale}
        label={t(locale, 'navBrand')}
        value={brand}
        editing="nav.brand"
        min={1}
        max={LIMITS.brand}
        update={textAt(['brand'])}
        change={change}
        onDone={onDone}
      />
      <NavText
        locale={locale}
        label={t(locale, 'navButtonText')}
        value={button.text}
        editing="nav.button.text"
        min={1}
        max={LIMITS.buttonText}
        update={textAt(['button', 'text'])}
        change={change}
        onDone={onDone}
      />
    </div>
  );
}

export function NavPanel(props: Readonly<NavPanelProps & { onClose: () => void }>) {
  const { locale, onClose } = props;
  const [tab, setTab] = useState('texts');
  const [socialOpen, setSocialOpen] = useState(false);
  return (
    <>
      <InspectorTabs
        header={
          <div className="flex items-start justify-between gap-2.5 pt-3.5 pr-3.5 pb-2.5 pl-4">
            <div className="flex min-w-0 flex-col gap-[3px]">
              <span className="text-[11px] font-semibold tracking-[0.06em] text-muted uppercase">
                {t(locale, 'navKicker')}
              </span>
              <h2 className="text-base font-bold">{t(locale, 'navTitle')}</h2>
            </div>
            <button
              type="button"
              aria-label={t(locale, 'navClose')}
              onClick={onClose}
              className="grid size-8 flex-none place-items-center rounded-[9px] border border-line bg-surface hover:bg-s3 focus-visible:outline-2 focus-visible:outline-ink"
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
        }
        label={t(locale, 'navPanels')}
        selected={tab}
        onSelect={setTab}
        tabs={[
          { id: 'texts', label: t(locale, 'navTabTexts'), content: <NavTextsPanel {...props} /> },
          { id: 'links', label: t(locale, 'navTabLinks'), content: <NavLinksPanel {...props} /> },
          {
            id: 'look',
            label: t(locale, 'navTabLook'),
            content: (
              <NavLookPanel {...props} socialOpen={socialOpen} onSocialOpen={setSocialOpen} />
            ),
          },
          { id: 'logo', label: t(locale, 'navTabLogo'), content: <NavLogoPanel {...props} /> },
          {
            id: 'notice',
            label: t(locale, 'navTabNotice'),
            content: <NavNoticePanel {...props} />,
          },
        ]}
      />
    </>
  );
}
