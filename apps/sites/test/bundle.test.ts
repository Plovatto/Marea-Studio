import { describe, expect, it } from 'vitest';

const bundle = import.meta.glob<string>('../build/**/*.js', {
  query: '?raw',
  import: 'default',
  eager: true,
});

const pageScript = () =>
  Object.entries(bundle)
    .filter(([path]) => /\/assets\/site-[\w-]+\.js$/.test(path))
    .map(([, code]) => code)
    .sort((a, b) => b.length - a.length)[0];

describe('published sites bundle', () => {
  it('leaves the font files and their list to the server', () => {
    const script = pageScript();

    expect(script).toBeDefined();
    expect(script).not.toMatch(/woff2|@font-face|unicode-range/);
  });

  it('does not include editor code', () => {
    const files = Object.entries(bundle);
    const editorOnly = /data-puck|puckeditor|addressAvailable|drizzle|better-auth/i;
    const withEditor = files.filter(([, code]) => editorOnly.test(code));

    expect(files.some(([path]) => path.includes('/client/'))).toBe(true);
    expect(withEditor.map(([path]) => path)).toEqual([]);
  });
});
