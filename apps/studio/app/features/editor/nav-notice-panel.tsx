import { createTranslator, studio } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { Segmented, Switch } from '@marea/ui';
import { NavText, PANEL, textAt } from './nav-fields.tsx';
import { setAnnouncementOn, setNav } from './nav-ops.ts';
import type { NavPanelProps } from './nav-props.ts';

const t = createTranslator(studio);

const DARK = '#111111';

type Swatch = 'brand' | 'support' | 'dark';

export function NavNoticePanel({ locale, site, change, onDone }: Readonly<NavPanelProps>) {
  const { announcement } = site.nav;
  const { theme } = site;
  const colors: Record<Swatch, string> = {
    brand: theme.accent.toUpperCase(),
    support: theme.accent2.toUpperCase(),
    dark: DARK,
  };
  const current = (Object.keys(colors) as Swatch[]).find((id) => colors[id] === announcement.color);
  const set = (key: 'closable' | 'marquee', value: boolean) => {
    change((state) => setNav(state, ['announcement', key], value));
  };
  return (
    <div className={PANEL}>
      <Switch
        large
        strong
        label={t(locale, 'navNoticeOn')}
        hint={t(locale, 'navNoticeHint')}
        checked={announcement.on}
        onChange={(checked) => {
          change((state) => setAnnouncementOn(state, checked, t(locale, 'navNoticeDefault')));
        }}
      />
      {announcement.on ? (
        <>
          <NavText
            locale={locale}
            label={t(locale, 'navNoticeText')}
            value={announcement.text}
            editing="nav.announcement.text"
            min={1}
            max={LIMITS.announcement}
            update={textAt(['announcement', 'text'])}
            change={change}
            onDone={onDone}
          />
          <Segmented<Swatch | ''>
            showLabel
            label={t(locale, 'navNoticeColor')}
            value={current ?? ''}
            options={[
              { value: 'brand', label: t(locale, 'navNoticeBrand') },
              { value: 'support', label: t(locale, 'navNoticeSupport') },
              { value: 'dark', label: t(locale, 'navNoticeDark') },
            ]}
            onChange={(id) => {
              if (id !== '')
                change((state) => setNav(state, ['announcement', 'color'], colors[id]));
            }}
          />
          <Switch
            large
            label={t(locale, 'navNoticeMarquee')}
            checked={announcement.marquee}
            onChange={(checked) => {
              set('marquee', checked);
            }}
          />
          <Switch
            large
            label={t(locale, 'navNoticeClosable')}
            checked={announcement.closable}
            onChange={(checked) => {
              set('closable', checked);
            }}
          />
        </>
      ) : null}
    </div>
  );
}
