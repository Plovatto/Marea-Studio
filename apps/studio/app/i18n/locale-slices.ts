import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { normalizePath, parseSync, type Plugin } from 'vite';

const MESSAGES_MODULE = 'virtual:marea-messages';

const RESOLVED_PREFIX = '\0';
const CLIENT_ENVIRONMENT = 'client';
const CATALOG_BARREL = 'index.ts';

type Node = Readonly<Record<string, unknown>>;

export interface CatalogSplit {
  shell: string;
  slices: ReadonlyMap<string, string>;
}

export interface LocaleSlicesOptions {
  catalogsDirectory: string;
  eagerCatalogs: readonly string[];
  locales: readonly string[];
}

const asNode = (value: unknown): Node | undefined =>
  typeof value === 'object' && value !== null ? (value as Node) : undefined;

const asNodes = (value: unknown): Node[] =>
  Array.isArray(value) ? value.map(asNode).filter((node): node is Node => node !== undefined) : [];

const propertyKey = (property: Node) => {
  const key = asNode(property.key);
  const name = key?.name ?? key?.value;
  return typeof name === 'string' ? name : undefined;
};

const propertyValue = (object: Node | undefined, name: string) =>
  asNodes(object?.properties).find((property) => propertyKey(property) === name);

const range = (node: Node | undefined) =>
  typeof node?.start === 'number' && typeof node.end === 'number'
    ? { start: node.start, end: node.end }
    : undefined;

function findCatalogDeclaration(program: Node) {
  for (const statement of asNodes(program.body)) {
    for (const declarator of asNodes(asNode(statement.declaration)?.declarations)) {
      const init = asNode(declarator.init);
      const name = asNode(declarator.id)?.name;
      const options = asNodes(init?.arguments)[0];
      if (asNode(init?.callee)?.name === 'defineCatalog' && typeof name === 'string' && options) {
        return { name, options };
      }
    }
  }
  return undefined;
}

export function splitCatalog(code: string): CatalogSplit | undefined {
  const declaration = findCatalogDeclaration(
    asNode(parseSync('catalog.ts', code, { lang: 'ts' }).program) ?? {},
  );
  const messages = asNode(propertyValue(declaration?.options, 'messages')?.value);
  const messagesRange = range(messages);
  if (!declaration || !messagesRange) return undefined;

  const slices = new Map<string, string>();
  for (const property of asNodes(messages?.properties)) {
    const locale = propertyKey(property);
    const valueRange = range(asNode(property.value));
    if (locale && valueRange) slices.set(locale, code.slice(valueRange.start, valueRange.end));
  }

  const shell = [
    code.slice(0, messagesRange.start),
    '{}',
    code.slice(messagesRange.end),
    `\nexport default ${declaration.name};\n`,
  ].join('');
  return { shell, slices };
}

export function localeModuleSource(
  locale: string,
  catalogs: readonly { file: string; split: CatalogSplit }[],
) {
  const imports = catalogs.map(
    ({ file }, index) =>
      `import catalog${String(index)} from ${JSON.stringify(normalizePath(file))};`,
  );
  const localeKey = JSON.stringify(locale);
  const assignments = catalogs.map(
    ({ split }, index) =>
      `catalog${String(index)}.messages[${localeKey}] = ${split.slices.get(locale) ?? '{}'};`,
  );
  return [...imports, ...assignments].join('\n');
}

export function loaderModuleSource(locales: readonly string[]) {
  const loaders = locales.map((locale) => {
    const target = JSON.stringify([MESSAGES_MODULE, locale].join('/'));
    return `${JSON.stringify(locale)}: () => import(${target})`;
  });
  return [
    `export const LOCALES = ${JSON.stringify(locales)};`,
    'export const BUNDLED = false;',
    `const loaders = { ${loaders.join(', ')} };`,
    'export const loadLocaleMessages = (locale) => loaders[locale]().then(() => undefined);',
  ].join('\n');
}

export function slicedCatalogFiles(options: LocaleSlicesOptions) {
  const eager = new Set([CATALOG_BARREL, ...options.eagerCatalogs]);
  return readdirSync(options.catalogsDirectory)
    .filter((name) => name.endsWith('.ts') && !eager.has(name))
    .map((name) => join(options.catalogsDirectory, name));
}

export function localeSlices(options: LocaleSlicesOptions): Plugin {
  const sliced = new Set(slicedCatalogFiles(options).map(normalizePath));

  return {
    name: 'marea-locale-slices',
    enforce: 'pre',
    resolveId(id) {
      if (id === MESSAGES_MODULE || id.startsWith(`${MESSAGES_MODULE}/`)) {
        return `${RESOLVED_PREFIX}${id}`;
      }
      return undefined;
    },
    load(id) {
      if (!id.startsWith(`${RESOLVED_PREFIX}${MESSAGES_MODULE}`)) return undefined;
      if (this.environment.name !== CLIENT_ENVIRONMENT) {
        return `export const LOCALES = ${JSON.stringify(options.locales)};\nexport const loadLocaleMessages = () => Promise.resolve();\nexport const BUNDLED = true;`;
      }
      const locale = id.slice(`${RESOLVED_PREFIX}${MESSAGES_MODULE}/`.length);
      if (!options.locales.includes(locale)) return loaderModuleSource(options.locales);
      const catalogs = [...sliced].flatMap((file) => {
        this.addWatchFile(file);
        const split = splitCatalog(readFileSync(file, 'utf8'));
        return split ? [{ file, split }] : [];
      });
      return localeModuleSource(locale, catalogs);
    },
    transform(code, id) {
      if (this.environment.name !== CLIENT_ENVIRONMENT) return undefined;
      const file = normalizePath(id.split('?')[0] ?? id);
      return sliced.has(file) ? splitCatalog(code)?.shell : undefined;
    },
  };
}
