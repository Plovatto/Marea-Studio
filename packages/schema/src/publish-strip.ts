import {
  HOSTED_APP_IDS,
  type HostedAppId,
  hostsLiveForm,
  isAppOnlyApp,
  isDeadAppSection,
  isStandingFormApp,
} from './apps-rules.ts';
import { LANGUAGES } from './enums.ts';
import { LIMITS } from './limits.ts';
import { withoutOrphanOffsets } from './offsets.ts';
import { SECTION_PARTS } from './section.ts';
import type { Site } from './site.ts';
import type { Translations } from './translation.ts';

interface Targeted {
  targetSectionId?: string | undefined;
}

const isGone = (gone: ReadonlySet<string>, button: Targeted) =>
  button.targetSectionId !== undefined && gone.has(button.targetSectionId);

function clearTarget<T extends Targeted>(button: T, gone: ReadonlySet<string>): T {
  if (!isGone(gone, button)) return button;
  return Object.fromEntries(
    Object.entries(button).filter(([key]) => key !== 'targetSectionId'),
  ) as T;
}

const unusedApps = (site: Site): ReadonlySet<string> =>
  new Set(
    Object.entries(site.apps)
      .filter(([app, entry]) => {
        if (entry === undefined) return false;
        if (isAppOnlyApp(app) && !entry.enabled) return true;
        return isStandingFormApp(app) && !hostsLiveForm(site, app);
      })
      .map(([app]) => app),
  );

type Retarget = <T extends Targeted & { text: string }>(button: T, gone: ReadonlySet<string>) => T;

function withoutTargets(
  site: Site,
  gone: ReadonlySet<string>,
  retarget: Retarget,
): Pick<Site, 'nav' | 'sections'> {
  return {
    nav: {
      ...site.nav,
      button: retarget(site.nav.button, gone),
      links: site.nav.links.filter((link) => !isGone(gone, link)),
    },
    sections: site.sections
      .filter((section) => !gone.has(section.id))
      .map((section) => {
        const free = section.free.filter(
          (element) => element.kind !== 'botao' || !isGone(gone, element),
        );
        return section.type === 'pricing'
          ? {
              ...section,
              free,
              items: section.items.map((plan) => ({
                ...plan,
                button: retarget(plan.button, gone),
              })),
            }
          : { ...section, free };
      }),
  };
}

export function withoutDeadAppSections(site: Site): Site {
  const { apps } = site;
  const dead = site.sections.filter((section) => isDeadAppSection(apps, section));
  const unused = unusedApps(site);
  if (dead.length === 0 && unused.size === 0) return site;
  const gone = new Set(dead.map((section) => section.id));
  return {
    ...site,
    apps: Object.fromEntries(Object.entries(apps).filter(([app]) => !unused.has(app))),
    ...withoutTargets(site, gone, clearTarget),
  };
}

function withoutPurpose(meta: Site['meta']): Site['meta'] {
  const rest = { ...meta };
  delete rest.goals;
  delete rest.vibe;
  return rest;
}

export const publishedSite = (site: Site): Site => {
  const live = withoutDeadAppSections(site);
  return {
    ...live,
    meta: withoutPurpose(live.meta),
    sections: live.sections.map((section) =>
      withoutOrphanOffsets(section, SECTION_PARTS[section.type] ?? []),
    ),
  };
};

function withoutTranslationsOf(
  translations: Translations,
  prefixes: readonly string[],
): Translations | undefined {
  const kept: Translations = {};
  for (const language of LANGUAGES) {
    const entries = translations[language];
    if (entries === undefined) continue;
    const rest = Object.fromEntries(
      Object.entries(entries).filter(
        ([field]) => !prefixes.some((prefix) => field.startsWith(prefix)),
      ),
    );
    if (Object.keys(rest).length > 0) kept[language] = rest;
  }
  return Object.keys(kept).length > 0 ? kept : undefined;
}

type SiteSection = Site['sections'][number];

const hidesItems = (section: SiteSection): boolean =>
  !section.hidden && 'itens' in section.hide && section.hide.itens === true;

const ITEM_HOSTED_APPS = ['plans', 'location'] as const satisfies readonly HostedAppId[];

type EmptiedContent = {
  [Type in SiteSection['type']]?: Partial<Extract<SiteSection, { type: Type }>['content']>;
};

const TRANSLATED_ITEM_CONTENT: EmptiedContent = {
  scratch_card: { reveal: '' },
  before_after: { before: '', after: '', beforeImage: undefined, afterImage: undefined },
  countdown: { endText: '' },
};

const UNTRANSLATED_ITEM_CONTENT: EmptiedContent = {
  countdown: { target: LIMITS.countdownFrom },
  contact: { button: '' },
  newsletter: { button: '', consent: '' },
  booking: { button: '' },
};

type ContentFieldsOf = (type: SiteSection['type']) => Record<string, unknown>;

const translatedContent: ContentFieldsOf = (type) => ({ ...TRANSLATED_ITEM_CONTENT[type] });

const allItemContent: ContentFieldsOf = (type) => ({
  ...TRANSLATED_ITEM_CONTENT[type],
  ...UNTRANSLATED_ITEM_CONTENT[type],
});

function withoutItemContent(section: SiteSection): SiteSection {
  const emptied = allItemContent(section.type);
  return { ...section, content: { ...section.content, ...emptied } } as SiteSection;
}

function withoutHiddenItems(section: SiteSection): SiteSection {
  if (!hidesItems(section)) return section;
  return withoutOrphanOffsets(
    withoutItemContent({ ...section, items: [] }),
    SECTION_PARTS[section.type] ?? [],
  );
}

function strandedPrefixes(
  site: Site,
  gone: ReadonlySet<string>,
  dropped: ReadonlySet<string>,
  contentFieldsOf: ContentFieldsOf,
): string[] {
  const links = site.nav.links.flatMap((link, index) =>
    isGone(gone, link) ? [`nav.links.${String(index)}.`] : [],
  );
  const button = isGone(gone, site.nav.button) ? ['nav.button.'] : [];
  const shown = site.sections.filter((section) => !gone.has(section.id));
  const inSections = shown.flatMap((section) => [
    ...section.free.flatMap((element) =>
      element.kind === 'botao' && isGone(gone, element) ? [`s.${section.id}.f.${element.id}.`] : [],
    ),
    ...(section.type === 'pricing'
      ? section.items.flatMap((plan) =>
          isGone(gone, plan.button) ? [`s.${section.id}.i.${plan.id}.button.`] : [],
        )
      : []),
  ]);
  const emptied = shown
    .filter(hidesItems)
    .flatMap((section) => [
      `s.${section.id}.i.`,
      ...Object.keys(contentFieldsOf(section.type)).map((field) => `s.${section.id}.c.${field}`),
    ]);
  const apps = [...dropped].map((app) => `apps.${app}.config.`);
  return [
    ...[...gone].map((id) => `s.${id}.`),
    ...links,
    ...button,
    ...inSections,
    ...emptied,
    ...apps,
  ];
}

const withoutText: Retarget = (button, gone) =>
  isGone(gone, button) ? { ...button, text: '' } : button;

function hiddenScope(site: Site) {
  const gone = new Set(site.sections.filter((section) => section.hidden).map(({ id }) => id));
  const emptied = new Set(site.sections.filter(hidesItems).map(({ id }) => id));
  const hosted = new Set<string>([
    ...HOSTED_APP_IDS.filter((app) => gone.has(site.apps[app]?.config.sectionId ?? '')),
    ...ITEM_HOSTED_APPS.filter((app) => emptied.has(site.apps[app]?.config.sectionId ?? '')),
  ]);
  return { gone, hosted };
}

export function hiddenFieldPrefixes(site: Site): string[] {
  const { gone, hosted } = hiddenScope(site);
  return strandedPrefixes(site, gone, hosted, translatedContent);
}

export function withoutHiddenSections(site: Site): Site {
  const { gone, hosted } = hiddenScope(site);
  if (gone.size === 0 && !site.sections.some(hidesItems)) return site;
  const { nav, sections } = withoutTargets(site, gone, withoutText);
  return {
    ...site,
    apps: Object.fromEntries(Object.entries(site.apps).filter(([app]) => !hosted.has(app))),
    nav,
    sections: sections.map(withoutHiddenItems),
    ...(site.translations === undefined
      ? {}
      : {
          translations: withoutTranslationsOf(
            site.translations,
            strandedPrefixes(site, gone, hosted, allItemContent),
          ),
        }),
  };
}
