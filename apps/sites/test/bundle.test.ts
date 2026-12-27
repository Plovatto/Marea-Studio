import { fontId } from '@marea/blocks/font-face';
import { PART_NAMES } from '@marea/blocks/part-names';
import { siteMessagesOf } from '@marea/i18n';
import { FONTS, LANGUAGES } from '@marea/schema';
import { describe, expect, it } from 'vitest';

const bundle = import.meta.glob<string>('../build/**/*.js', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const fontStyles = Object.keys(
  import.meta.glob('../build/client/assets/font-*.css', { query: '?url', import: 'default' }),
);

const fontFiles = Object.keys(
  import.meta.glob('../build/client/assets/*.woff2', { query: '?url', import: 'default' }),
);

const MAX_RAW_BYTES = 480_000;
const MAX_GZIP_BYTES = 145_000;
const MAX_PART_BYTES = 20_000;
const MAX_PARTS_BYTES = 50_000;
const NON_LATIN = new Set<string>(['ja', 'ko', 'zh-Hans']);
const SCRIPT_LINK = /\.\/([\w.-]+\.js)/g;

const pageScript = () =>
  Object.entries(bundle)
    .filter(([path]) => /\/client\/assets\/site-[\w-]+\.js$/.test(path))
    .map(([, code]) => code)
    .sort((a, b) => b.length - a.length)[0] ?? '';

const partFile = (file: string) =>
  Object.entries(bundle).find(([path]) => path.endsWith(`/client/assets/${file}`))?.[1];

const serverCode = () =>
  Object.entries(bundle)
    .filter(([path]) => path.includes('/server/'))
    .map(([, code]) => code)
    .join('\n');

const bytesOf = (code: string) => new TextEncoder().encode(code).length;

async function gzipBytes(code: string) {
  const stream = new Blob([code]).stream().pipeThrough(new CompressionStream('gzip'));
  return (await new Response(stream).arrayBuffer()).byteLength;
}

describe('published sites bundle', () => {
  it('does not include editor code', () => {
    const files = Object.entries(bundle);
    const editorOnly = /data-puck|puckeditor|addressAvailable|drizzle|better-auth/i;
    const withEditor = files.filter(([, code]) => editorOnly.test(code));

    expect(files.some(([path]) => path.includes('/client/'))).toBe(true);
    expect(withEditor.map(([path]) => path)).toEqual([]);
  });

  it('stays within the size budget of the page script', async () => {
    const script = pageScript();

    expect(bytesOf(script)).toBeGreaterThan(100_000);
    expect(bytesOf(script)).toBeLessThan(MAX_RAW_BYTES);
    expect(await gzipBytes(script)).toBeLessThan(MAX_GZIP_BYTES);
  });

  it('leaves the font files and their list to the server', () => {
    expect(pageScript()).not.toMatch(/woff2|@font-face/);
  });

  it.each(LANGUAGES)('carries no text of the %s catalogs', (locale) => {
    const script = pageScript();
    const texts = Object.values(siteMessagesOf(locale)).flatMap((catalog) =>
      Object.values(catalog),
    );
    const quoted = (text: string) =>
      ['"', "'", '`'].some((mark) => script.includes(`${mark}${text}${mark}`));
    const sentence = (text: string) => text.length > 12 && text.includes(' ');
    const carried = texts.filter(
      (text) =>
        (sentence(text) && script.includes(text)) || (NON_LATIN.has(locale) && quoted(text)),
    );

    expect(carried).toEqual([]);
  });

  it('serves every part the page script loads on demand from the client assets', () => {
    const paths = Object.keys(bundle);
    const names = [...pageScript().matchAll(SCRIPT_LINK)].map((match) => match[1] ?? '');

    expect(names.length).toBeGreaterThanOrEqual(PART_NAMES.length);
    for (const name of names) {
      expect(
        paths.some((path) => path.endsWith(`/client/assets/${name}`)),
        name,
      ).toBe(true);
      expect(
        paths.some((path) => path.endsWith(`/server/assets/${name}`)),
        name,
      ).toBe(false);
    }
  });

  it('lets the Worker preload each part with the files it imports, all in the client assets', () => {
    const server = serverCode();
    const found = PART_NAMES.map((name) => ({
      name,
      files: new RegExp(`${name}=([\\w.,-]+)`).exec(server)?.[1]?.split(',') ?? [],
    })).filter((part) => part.files.length > 0);

    expect(found).toHaveLength(PART_NAMES.length);
    for (const { name, files } of found) {
      expect(files[0], name).toMatch(new RegExp(`^${name}-[\\w-]{8}\\.js$`));
      for (const file of files) {
        expect(partFile(file), file).toBeDefined();
      }
    }
  });

  it('keeps each part and all the parts together small', () => {
    const server = serverCode();
    const files = new Set(
      PART_NAMES.flatMap(
        (name) => new RegExp(`${name}=([\\w.,-]+)`).exec(server)?.[1]?.split(',') ?? [],
      ),
    );
    const sizes = [...files].map((file) => bytesOf(partFile(file) ?? ''));

    expect(sizes.length).toBeGreaterThanOrEqual(PART_NAMES.length);
    expect(Math.max(...sizes)).toBeLessThan(MAX_PART_BYTES);
    expect(sizes.reduce((sum, size) => sum + size, 0)).toBeLessThan(MAX_PARTS_BYTES);
  });
});

describe('font styles of a build', () => {
  const fileOf = (family: string) =>
    new RegExp(`${family}=(assets/font-[\\w-]+\\.css)`).exec(serverCode())?.[1] ?? '';

  it('writes one stylesheet per family into the client assets and lists each for the Worker', () => {
    for (const family of FONTS) {
      const file = fileOf(family);
      expect(file, family).toMatch(/^assets\/font-[\w-]+-[\w-]{8}\.css$/);
      expect(
        fontStyles.some((path) => path.endsWith(`/${file}`)),
        family,
      ).toBe(true);
    }
  });

  it('has the font files of every family in the client assets, next to its stylesheet', () => {
    expect(fontStyles).toHaveLength(FONTS.length);
    for (const family of FONTS) {
      const prefix = `/${fontId(family)}-latin-`;
      expect(
        fontFiles.some((path) => path.includes(prefix)),
        family,
      ).toBe(true);
    }
  });
});
