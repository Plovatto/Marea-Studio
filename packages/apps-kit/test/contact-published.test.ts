import { describe, expect, it } from 'vitest';
import { publishedContactFields } from '../src/index.ts';

const FIELDS = [
  { id: 'field000001', label: 'Name', type: 'name', required: true },
  { id: 'field000002', label: 'E-mail', type: 'email', required: true },
  { id: 'field000003', label: 'Message', type: 'long_text', required: false },
];

const section = (patch: object = {}) => ({
  id: 'contactsec1',
  type: 'contact',
  hidden: false,
  hide: {},
  items: FIELDS,
  ...patch,
});

const published = (patch: { app?: object; sections?: unknown[] } = {}) => ({
  apps: {
    contact_form: {
      enabled: true,
      config: { sectionId: 'contactsec1', notify: true },
      ...patch.app,
    },
  },
  sections:
    patch.sections ??
    [{ id: 'faq0000001', type: 'faq' }, section()].map((entry) => ({
      hidden: false,
      hide: {},
      items: [],
      ...entry,
    })),
});

describe('contact fields of the published site', () => {
  it('reads the id, type and required flag of each field, and nothing else', () => {
    expect(publishedContactFields(published())).toEqual([
      { id: 'field000001', type: 'name', required: true },
      { id: 'field000002', type: 'email', required: true },
      { id: 'field000003', type: 'long_text', required: false },
    ]);
  });

  it.each([{}, { itens: false }, { titulo: true }, { titulo: true, texto: true }])(
    'reads the fields when the hidden parts are %j',
    (hide) => {
      const fields = publishedContactFields(published({ sections: [section({ hide })] }));

      expect(fields).toHaveLength(3);
    },
  );

  it('finds nothing while the app is off', () => {
    expect(publishedContactFields(published({ app: { enabled: false } }))).toBeUndefined();
  });

  it('finds nothing when the site has no contact app', () => {
    expect(publishedContactFields({ ...published(), apps: {} })).toBeUndefined();
  });

  it('finds nothing when the app points to another section or to one that is not a contact form', () => {
    expect(
      publishedContactFields(published({ app: { config: { sectionId: 'faq0000001' } } })),
    ).toBeUndefined();
    expect(
      publishedContactFields(published({ app: { config: { sectionId: 'missing0001' } } })),
    ).toBeUndefined();
  });

  it('finds nothing when the section is hidden or its items part is hidden', () => {
    expect(
      publishedContactFields(published({ sections: [section({ hidden: true })] })),
    ).toBeUndefined();
    expect(
      publishedContactFields(published({ sections: [section({ hide: { itens: true } })] })),
    ).toBeUndefined();
  });

  it('finds nothing when a field has a type outside the closed list or the list is empty', () => {
    const bad = [{ ...FIELDS[0], type: 'url' }];
    expect(
      publishedContactFields(published({ sections: [section({ items: bad })] })),
    ).toBeUndefined();
    expect(
      publishedContactFields(published({ sections: [section({ items: [] })] })),
    ).toBeUndefined();
    expect(
      publishedContactFields(published({ sections: [section({ items: 'x' })] })),
    ).toBeUndefined();
  });

  it.each([null, 'text', 42, [], {}, { apps: {}, sections: 'x' }])(
    'finds nothing in %j',
    (value) => {
      expect(publishedContactFields(value)).toBeUndefined();
    },
  );
});
