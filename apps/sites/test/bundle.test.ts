import { describe, expect, it } from 'vitest';

const bundle = import.meta.glob<string>('../build/**/*.js', {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('published sites bundle', () => {
  it('does not include editor code', () => {
    const files = Object.entries(bundle);
    const editorOnly = /data-puck|puckeditor|addressAvailable|better-auth/i;
    const serverOnly = /drizzle|MASTER_ENCRYPTION_KEY|asaas-access-token/i;
    const withEditor = files.filter(
      ([path, code]) =>
        editorOnly.test(code) || (path.includes('/client/') && serverOnly.test(code)),
    );

    expect(files.some(([path]) => path.includes('/client/'))).toBe(true);
    expect(withEditor.map(([path]) => path)).toEqual([]);
  });
});
