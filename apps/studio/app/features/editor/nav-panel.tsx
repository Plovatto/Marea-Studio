import { createTranslator, studio } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { useState } from 'react';
import { InspectorHeader } from './inspector-header.tsx';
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
          <InspectorHeader
            kicker={t(locale, 'navKicker')}
            title={t(locale, 'navTitle')}
            closeLabel={t(locale, 'navClose')}
            onClose={onClose}
          />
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
