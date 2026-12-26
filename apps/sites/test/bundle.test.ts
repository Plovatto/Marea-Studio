import { siteMessagesOf } from '@marea/i18n';
import { describe, expect, it } from 'vitest';

const bundle = import.meta.glob<string>('../build/**/*.js', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const MAX_RAW_BYTES = 480_000;
const MAX_GZIP_BYTES = 145_000;
const SCRIPT_LINK = /\.\/([\w.-]+\.js)/g;

const pageScript = () =>
  Object.entries(bundle)
    .filter(([path]) => /\/client\/assets\/site-[\w-]+\.js$/.test(path))
    .map(([, code]) => code)
    .sort((a, b) => b.length - a.length)[0] ?? '';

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

  it.each(['en', 'ja', 'de'] as const)('carries no text of the %s catalogs', (locale) => {
    const script = pageScript();
    const texts = Object.values(siteMessagesOf(locale)).flatMap((catalog) =>
      Object.values(catalog),
    );
    const carried = texts.filter((text) => text.length > 24 && script.includes(text));

    expect(carried).toEqual([]);
  });

  it('serves every part the page script loads on demand from the client assets', () => {
    const paths = Object.keys(bundle);
    const names = [...pageScript().matchAll(SCRIPT_LINK)].map((match) => match[1] ?? '');

    expect(names.length).toBeGreaterThanOrEqual(10);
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
});
