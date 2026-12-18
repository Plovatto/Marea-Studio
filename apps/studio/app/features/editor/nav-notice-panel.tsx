import { createTranslator, studio } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { Checkbox, Segmented } from '@marea/ui';
import { NavText, textAt } from './nav-fields.tsx';
import { setNav } from './nav-ops.ts';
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
  const empty = announcement.text === '';
  const set = (key: 'on' | 'closable' | 'marquee', value: boolean) => {
    change((state) => setNav(state, ['announcement', key], value));
  };
  return (
    <div className="grid content-start gap-4">
      <Checkbox
        label={t(locale, 'navNoticeOn')}
        checked={announcement.on}
        onChange={(checked) => {
          set('on', checked);
        }}
      />
      <NavText
        locale={locale}
        label={t(locale, 'navNoticeText')}
        value={announcement.text}
        editing="nav.announcement.text"
        min={announcement.on ? 1 : 0}
        max={LIMITS.announcement}
        update={textAt(['announcement', 'text'])}
        change={change}
        onDone={onDone}
      />
      {empty && !announcement.on ? (
        <p className="text-sm">{t(locale, 'navNoticeNeedsText')}</p>
      ) : null}
      <Segmented<Swatch | ''>
        label={t(locale, 'navNoticeColor')}
        value={current ?? ''}
        options={[
          { value: 'brand', label: t(locale, 'navNoticeBrand') },
          { value: 'support', label: t(locale, 'navNoticeSupport') },
          { value: 'dark', label: t(locale, 'navNoticeDark') },
        ]}
        onChange={(id) => {
          if (id !== '') change((state) => setNav(state, ['announcement', 'color'], colors[id]));
        }}
      />
      <Checkbox
        label={t(locale, 'navNoticeMarquee')}
        checked={announcement.marquee}
        onChange={(checked) => {
          set('marquee', checked);
        }}
      />
      <Checkbox
        label={t(locale, 'navNoticeClosable')}
        checked={announcement.closable}
        onChange={(checked) => {
          set('closable', checked);
        }}
      />
    </div>
  );
}
