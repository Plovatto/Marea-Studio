import { createTranslator, studio } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { useState } from 'react';
import { NavText, TargetSelect, textAt } from './nav-fields.tsx';
import { NavLinksPanel } from './nav-links-panel.tsx';
import { NavLogoPanel } from './nav-logo-panel.tsx';
import { NavLookPanel } from './nav-look-panel.tsx';
import { NavNoticePanel } from './nav-notice-panel.tsx';
import { setNavButtonTarget } from './nav-ops.ts';
import type { NavPanelProps } from './nav-props.ts';
import { PanelTabs } from './panel-tabs.tsx';

const t = createTranslator(studio);

function NavTextsPanel({ locale, site, change, onDone }: Readonly<NavPanelProps>) {
  const { brand, button } = site.nav;
  return (
    <div className="grid content-start gap-4">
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
        label={t(locale, 'fieldButton')}
        value={button.text}
        editing="nav.button.text"
        min={1}
        max={LIMITS.buttonText}
        update={textAt(['button', 'text'])}
        change={change}
        onDone={onDone}
      />
      <TargetSelect
        locale={locale}
        label={t(locale, 'navButtonTarget')}
        site={site}
        value={button.targetSectionId}
        onChange={(id) => {
          change((current) => setNavButtonTarget(current, id));
        }}
      />
    </div>
  );
}

export function NavPanel(props: Readonly<NavPanelProps>) {
  const { locale } = props;
  const [tab, setTab] = useState('texts');
  return (
    <PanelTabs
      label={t(locale, 'navPanels')}
      selected={tab}
      onSelect={setTab}
      tabs={[
        { id: 'texts', label: t(locale, 'navTabTexts'), content: <NavTextsPanel {...props} /> },
        { id: 'links', label: t(locale, 'navTabLinks'), content: <NavLinksPanel {...props} /> },
        { id: 'look', label: t(locale, 'navTabLook'), content: <NavLookPanel {...props} /> },
        { id: 'logo', label: t(locale, 'navTabLogo'), content: <NavLogoPanel {...props} /> },
        { id: 'notice', label: t(locale, 'navTabNotice'), content: <NavNoticePanel {...props} /> },
      ]}
    />
  );
}
