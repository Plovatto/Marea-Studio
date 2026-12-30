import { SITE_CATALOG_FILES } from '@marea/i18n/site';
import { LANGUAGES } from '@marea/schema';
import { readFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { parseSync } from 'vite';
import { describe, expect, it } from 'vitest';
import {
  loaderModuleSource,
  localeModuleSource,
  slicedCatalogFiles,
  splitCatalog,
} from './locale-slices.ts';

const catalogsDirectory = resolve(import.meta.dirname, '../../../../packages/i18n/src/catalogs');
const siteMessagesFile = resolve(
  import.meta.dirname,
  '../../../../packages/i18n/src/site-messages.ts',
);

const eagerCatalogs = SITE_CATALOG_FILES;
const options = { catalogsDirectory, eagerCatalogs, locales: LANGUAGES };

const catalogModules = import.meta.glob<Record<string, unknown>>(
  '../../../../packages/i18n/src/catalogs/*.ts',
  { eager: true },
);

const files = slicedCatalogFiles(options);
const splits = files.flatMap((file) => {
  const split = splitCatalog(readFileSync(file, 'utf8'));
  return split ? [{ file, split }] : [];
});

interface SliceProperty {
  key: { name?: string; value?: string };
  value: unknown;
}

type MessageValue = string | { [form: string]: MessageValue };

const literalText = (node: unknown): unknown => {
  const value = node as {
    type: string;
    value?: unknown;
    quasis?: { value: { cooked: string } }[];
    properties?: SliceProperty[];
  };
  if (value.type === 'Literal' && typeof value.value === 'string') return value.value;
  if (value.type === 'TemplateLiteral' && value.quasis?.length === 1)
    return value.quasis[0]?.value.cooked ?? '';
  if (value.type === 'ObjectExpression')
    return Object.fromEntries(
      (value.properties ?? []).map((property) => [
        property.key.value ?? property.key.name ?? '',
        literalText(property.value),
      ]),
    );
  throw new Error(`unexpected message node ${value.type}`);
};

const evaluate = (text: string) => {
  const declaration = parseSync('slice.ts', `export default ${text};`, { lang: 'ts' }).program
    .body[0] as { declaration: { properties: SliceProperty[] } };
  return Object.fromEntries(
    declaration.declaration.properties.map((property) => [
      property.key.value ?? property.key.name ?? '',
      literalText(property.value),
    ]),
  );
};

const realMessages = (file: string, locale: string) => {
  const module = Object.entries(catalogModules).find(
    ([path]) => basename(path) === basename(file),
  )?.[1];
  const catalog = Object.values(module ?? {}).find(
    (value): value is { messages: Record<string, Record<string, MessageValue>> } =>
      typeof value === 'object' && value !== null && 'messages' in value,
  );
  return catalog?.messages[locale];
};

describe('locale slices', () => {
  it('slices every catalog except the site ones that render in any language', () => {
    expect(files).toHaveLength(Object.keys(catalogModules).length - 1 - eagerCatalogs.length);
    expect(splits).toHaveLength(files.length);
    expect(files.map((file) => basename(file))).not.toContain('index.ts');
    for (const name of eagerCatalogs)
      expect(files.map((file) => basename(file))).not.toContain(name);
  });

  it('keeps the eager list equal to the catalogs the site messages import', () => {
    const imported = [
      ...readFileSync(siteMessagesFile, 'utf8').matchAll(/catalogs\/([\w-]+\.ts)'/g),
    ]
      .map((match) => match[1] ?? '')
      .sort((a, b) => a.localeCompare(b));
    expect(imported).toEqual([...eagerCatalogs].sort((a, b) => a.localeCompare(b)));
  });

  it('splits each catalog into one slice per language, equal to the real messages', () => {
    for (const { file, split } of splits) {
      expect(split, basename(file)).toBeDefined();
      expect([...split.slices.keys()], basename(file)).toEqual([...LANGUAGES]);
      for (const locale of LANGUAGES) {
        expect(evaluate(split.slices.get(locale) ?? ''), `${basename(file)} ${locale}`).toEqual(
          realMessages(file, locale),
        );
      }
    }
  });

  it('leaves no message text in the shell', () => {
    for (const { file, split } of splits) {
      expect(split.shell.length, basename(file)).toBeLessThan(1_000);
      expect(split.shell).toContain('messages: {}');
      expect(split.shell).toMatch(/export default \w+;\n$/);
    }
  });

  it('loads one language into every catalog of one locale module', () => {
    const source = localeModuleSource('ja', splits);
    const assignments = source.match(/^catalog\d+\.messages\["ja"\] = /gm) ?? [];
    expect(assignments).toHaveLength(files.length);
    expect(source.match(/^import catalog\d+ from /gm)?.length).toBe(files.length);
    for (const other of LANGUAGES.filter((language) => language !== 'ja')) {
      expect(source).not.toContain(`messages["${other}"]`);
    }
  });

  it('loads each language from its own module', () => {
    const source = loaderModuleSource(LANGUAGES);
    expect(source.match(/import\("virtual:marea-messages\/[\w-]+"\)/g)?.length).toBe(
      LANGUAGES.length,
    );
    expect(source).toContain('export const LOCALES = ');
    expect(source).toContain('export const BUNDLED = false;');
  });

  it('refuses source without a catalog', () => {
    expect(splitCatalog('export const value = 1;')).toBeUndefined();
  });
});
