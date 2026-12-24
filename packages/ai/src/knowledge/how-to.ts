import { SECTION_NAME_KEYS, type Locale } from '@marea/i18n';
import { LIMITS } from '@marea/schema';
import { path, quoted, tApps, tAssistant, tPurpose, tStudio, tTemplates } from './labels.ts';

type StudioKey = Parameters<typeof tStudio>[1];

export const PLACES = {
  section: {
    navTabTexts: [],
    items: ['addItem'],
    sectionTabBackground: ['bgType'],
    sectionTabAnimation: ['animPartLabel'],
  },
  menu: {
    navTabTexts: ['navBrand', 'navButtonText'],
    navTabLinks: ['navAddLink'],
    navTabLook: ['navLayout', 'navStyle', 'navShowButton', 'navSocialSwitch'],
    navTabLogo: ['navLogoType'],
    navTabNotice: ['navNoticeOn'],
  },
  look: {
    readyStyles: [],
    groupColors: ['colorPage', 'colorBrand', 'colorSupport'],
    groupFonts: ['titleSize'],
    groupButtons: ['buttonStyle', 'buttonSize'],
    groupCards: ['cardStyle'],
    corners: ['cornersLabel'],
  },
} as const satisfies Record<string, Partial<Record<StudioKey, readonly StudioKey[]>>>;

type Places = typeof PLACES;

export type PlaceKey = {
  [Area in keyof Places]:
    keyof Places[Area] | Extract<Places[Area][keyof Places[Area]], readonly unknown[]>[number];
}[keyof Places];

const placesIn = (locale: Locale, area: keyof typeof PLACES) =>
  Object.entries<readonly PlaceKey[]>(PLACES[area])
    .map(([place, things]) => {
      const name = quoted(tStudio(locale, place as PlaceKey));
      const inside = quoted(...things.map((thing) => tStudio(locale, thing)));
      return things.length === 0 ? name : `${name} (has ${inside})`;
    })
    .join(', ');

const TOPICS = {
  sections: (locale: Locale) =>
    `Sections: ${path(tStudio(locale, 'tabPage'), tStudio(locale, 'sections'))} lists them. ${quoted(tStudio(locale, 'addSection'))} adds one; each has ${quoted(tStudio(locale, 'moveUp'), tStudio(locale, 'moveDown'), tStudio(locale, 'hideSection'), tStudio(locale, 'removeSection'))}. At most ${String(LIMITS.sections)}.`,
  editing: (locale: Locale) =>
    `Texts and items: click the section on the page; a panel opens on the right with the tabs ${placesIn(locale, 'section')}. A double click on a text of the page edits it in place.`,
  prices: (locale: Locale) =>
    `Prices and plan names: click the plans section, tab ${quoted(tStudio(locale, 'items'))}.`,
  loose: (locale: Locale) =>
    `Pictures and loose elements: tab ${quoted(tStudio(locale, 'tabAdd'))} has ${quoted(tStudio(locale, 'freeKindImage'), tStudio(locale, 'freeKindText'), tStudio(locale, 'freeKindButton'), tStudio(locale, 'freeKindBadge'), tStudio(locale, 'freeKindShape'))}; click or drag to the page, then drag to place it.`,
  look: (locale: Locale) =>
    `Look of the whole page: tab ${quoted(tStudio(locale, 'tabAppearance'))}, groups ${placesIn(locale, 'look')}. Goal and vibe: group ${quoted(tPurpose(locale, 'panelTitle'))}.`,
  ownStyles: (locale: Locale) =>
    `Own button or card: ${path(tStudio(locale, 'tabAppearance'), tStudio(locale, 'groupButtons'), tAssistant(locale, 'createWithAi'))} (or ${quoted(tStudio(locale, 'groupCards'))}). Own background: click a section, ${path(tStudio(locale, 'sectionTabBackground'), tAssistant(locale, 'createWithAi'))}. At most ${String(LIMITS.customStyles)} of each.`,
  backgrounds: (locale: Locale) =>
    `Background picture: click the section, ${path(tStudio(locale, 'sectionTabBackground'), tStudio(locale, 'bgType'), tStudio(locale, 'bgImage'))}.`,
  menu: (locale: Locale) =>
    `Top menu: click it on the page; a panel opens on the right with the tabs ${placesIn(locale, 'menu')}.`,
  apps: (locale: Locale) =>
    `Apps: tab ${quoted(tApps(locale, 'tabLabel'))}, ${quoted(tApps(locale, 'open'))} on the app, then ${quoted(tApps(locale, 'enable'))}.`,
  publish: (locale: Locale) =>
    `Top bar: ${quoted(tStudio(locale, 'publish'))} puts the page on the internet and must be pressed again after changes; ${quoted(tStudio(locale, 'unpublish'))} appears after the first time; ${quoted(tStudio(locale, 'deleteSite'))}, ${quoted(tStudio(locale, 'undo'), tStudio(locale, 'redo'))}; preview as ${quoted(tStudio(locale, 'deviceDesktop'), tStudio(locale, 'deviceTablet'), tStudio(locale, 'devicePhone'))}. Editing saves by itself.`,
  ownKey: (locale: Locale) =>
    `Own free Gemini key (AI without credits): when the credits of the day end, the link ${quoted(tStudio(locale, 'aiKeyQuotaEnded'))} shows up here.`,
  home: (locale: Locale) =>
    `${quoted(tStudio(locale, 'mySites'))} (link at the top left of the editor): ${quoted(tStudio(locale, 'newSite'), tStudio(locale, 'renameSite'), tStudio(locale, 'changeAddress'), tStudio(locale, 'startLink'))}. ${quoted(tStudio(locale, 'startLink'))} builds a page from a description.`,
};

const HOW_TO = Object.values(TOPICS);

const sectionNames = (locale: Locale) =>
  Object.entries(SECTION_NAME_KEYS)
    .map(([type, key]) => `${type} = ${quoted(tTemplates(locale, key))}`)
    .join(', ');

export const howToLines = (locale: Locale) => [
  ...HOW_TO.map((write) => write(locale)),
  `Names of the sections in the editor: ${sectionNames(locale)}.`,
];
