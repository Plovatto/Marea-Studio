import { describe, expect, it } from 'vitest';

const bundle = import.meta.glob<string>('../build/**/*.js', {
  query: '?raw',
  import: 'default',
  eager: true,
});

describe('published sites bundle', () => {
  it('does not include the visual editor', () => {
    const files = Object.entries(bundle);
    const withEditor = files.filter(([, code]) => /data-puck|puckeditor/i.test(code));

    expect(files.length).toBeGreaterThan(0);
    expect(withEditor.map(([path]) => path)).toEqual([]);
  });
});
