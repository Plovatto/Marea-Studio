import { describe, expect, it } from 'vitest';
import example from '../examples/basic-site.json' with { type: 'json' };
import {
  APP_IDS,
  APP_SECTION_TYPES,
  collectFields,
  CONTACT_FIELD_TYPES,
  contactFormConfigSchema,
  hasVisibleSection,
  hostsSection,
  isPublishedSection,
  LIMITS,
  presetAnimation,
  sectionSchema,
  siteSchema,
  type ContactFormConfig,
} from '../src/index.ts';

const base = siteSchema.parse(example);

const HOST = 'contactsec1';

const faq = base.sections.find((section) => section.type === 'faq');
if (!faq) throw new Error('fixture');

const field = (index: number, patch: object = {}) => ({
  id: `field${String(index).padStart(6, '0')}`,
  label: `Field ${String(index)}`,
  type: 'text',
  required: false,
  ...patch,
});

const FIELDS = [
  field(1, { label: 'Name', type: 'name', required: true }),
  field(2, { label: 'E-mail', type: 'email', required: true }),
  field(3, { label: 'Message', type: 'long_text' }),
];

const contactSection = (patch: object = {}) => ({
  ...faq,
  id: HOST,
  type: 'contact',
  content: { title: 'Talk to us', button: 'Send' },
  items: FIELDS,
  hide: {},
  offsets: {},
  animation: presetAnimation('contact', 'padrao'),
  ...patch,
});

const valid = (patch: object = {}) => sectionSchema.safeParse(contactSection(patch)).success;

const withItems = (items: unknown[]) => valid({ items });

const config = (patch: Partial<ContactFormConfig> = {}): ContactFormConfig => ({
  sectionId: HOST,
  notify: true,
  ...patch,
});

const withApp = (patch: Partial<ContactFormConfig> = {}, enabled = true, sections = true) => ({
  ...base,
  sections: sections ? [...base.sections, contactSection()] : base.sections,
  apps: { contact_form: { enabled, config: config(patch) } },
});

const accepted = (value: unknown) => siteSchema.safeParse(value).success;

describe('contact section', () => {
  it('accepts the default fields, one look and the heading parts', () => {
    expect(valid()).toBe(true);
    expect(valid({ variant: 'cards' })).toBe(false);
    expect(sectionSchema.parse(contactSection()).animation).toEqual(
      presetAnimation('contact', 'padrao'),
    );
  });

  it('keeps the closed list of field types', () => {
    expect(CONTACT_FIELD_TYPES).toEqual(['name', 'email', 'phone', 'text', 'long_text']);
    for (const type of CONTACT_FIELD_TYPES) {
      expect(withItems([field(1, { type, required: true })])).toBe(true);
    }
    expect(withItems([field(1, { type: 'password', required: true })])).toBe(false);
    expect(withItems([field(1, { type: 'html', required: true })])).toBe(false);
    expect(withItems([field(1, { type: undefined, required: true })])).toBe(false);
  });

  it('needs 1 to 8 fields', () => {
    expect(withItems([])).toBe(false);
    expect(withItems([field(1, { required: true })])).toBe(true);
    const eight = Array.from({ length: LIMITS.contactFields }, (_, index) =>
      field(index + 1, { required: index === 0 }),
    );
    expect(LIMITS.contactFields).toBe(8);
    expect(withItems(eight)).toBe(true);
    expect(withItems([...eight, field(9)])).toBe(false);
  });

  it('refuses repeated field ids', () => {
    expect(withItems([field(1, { required: true }), field(1)])).toBe(false);
  });

  it('allows at most one e-mail field', () => {
    expect(withItems([field(1, { type: 'email', required: true })])).toBe(true);
    expect(
      withItems([field(1, { type: 'email', required: true }), field(2, { type: 'email' })]),
    ).toBe(false);
    expect(
      withItems([
        field(1, { type: 'name', required: true }),
        field(2),
        field(3, { type: 'phone' }),
      ]),
    ).toBe(true);
  });

  it('allows several fields of the other types', () => {
    expect(
      withItems([
        field(1, { type: 'text', required: true }),
        field(2, { type: 'text' }),
        field(3, { type: 'name' }),
        field(4, { type: 'name' }),
      ]),
    ).toBe(true);
  });

  it('needs at least one required field', () => {
    expect(withItems([field(1), field(2)])).toBe(false);
    expect(withItems([field(1), field(2, { required: true })])).toBe(true);
    expect(withItems([field(1, { required: 'yes' })])).toBe(false);
  });

  it('trims the label and keeps it between 1 and 80 characters', () => {
    const longest = 'a'.repeat(LIMITS.contactLabel);
    expect(LIMITS.contactLabel).toBe(80);
    expect(withItems([field(1, { label: longest, required: true })])).toBe(true);
    expect(withItems([field(1, { label: `${longest}a`, required: true })])).toBe(false);
    expect(withItems([field(1, { label: '', required: true })])).toBe(false);
    expect(withItems([field(1, { label: '   ', required: true })])).toBe(false);
    const parsed = sectionSchema.parse(
      contactSection({ items: [field(1, { label: '  Seu nome  ', required: true })] }),
    );
    expect(parsed.items[0]).toMatchObject({ label: 'Seu nome' });
  });

  it('counts emoji as one character and keeps accents', () => {
    expect(withItems([field(1, { label: '😀'.repeat(LIMITS.contactLabel), required: true })])).toBe(
      true,
    );
    expect(
      withItems([field(1, { label: '😀'.repeat(LIMITS.contactLabel + 1), required: true })]),
    ).toBe(false);
    expect(withItems([field(1, { label: 'Endereço de e-mail', required: true })])).toBe(true);
  });

  it('refuses line breaks and control characters in a label', () => {
    expect(withItems([field(1, { label: 'a\nb', required: true })])).toBe(false);
    expect(withItems([field(1, { label: 'a\u0000b', required: true })])).toBe(false);
  });

  it('refuses unknown fields in a field and in the section', () => {
    expect(withItems([field(1, { required: true, placeholder: 'x' })])).toBe(false);
    expect(valid({ content: { title: 'Talk', button: 'Send', action: '/x' } })).toBe(false);
  });

  it('needs a button text of 1 to 30 characters', () => {
    expect(valid({ content: { button: 'S' } })).toBe(true);
    expect(valid({ content: { button: 'a'.repeat(LIMITS.buttonText) } })).toBe(true);
    expect(valid({ content: { button: 'a'.repeat(LIMITS.buttonText + 1) } })).toBe(false);
    expect(valid({ content: { button: '' } })).toBe(false);
    expect(valid({ content: { button: '  ' } })).toBe(false);
    expect(valid({ content: { title: 'Talk' } })).toBe(false);
  });
});

describe('contact form app contract', () => {
  it('has the app id, hosts the contact section and keeps one settings flag', () => {
    expect(APP_IDS).toContain('contact_form');
    expect(APP_SECTION_TYPES.contact_form).toBe('contact');
    expect(contactFormConfigSchema.safeParse(config()).success).toBe(true);
    expect(contactFormConfigSchema.safeParse(config({ notify: false })).success).toBe(true);
  });

  it('refuses unknown settings and a notify that is not a boolean', () => {
    expect(contactFormConfigSchema.safeParse({ ...config(), webhook: 'x' }).success).toBe(false);
    expect(contactFormConfigSchema.safeParse({ ...config(), notify: 'yes' }).success).toBe(false);
    expect(contactFormConfigSchema.safeParse({ sectionId: HOST }).success).toBe(false);
    expect(contactFormConfigSchema.safeParse({ notify: true }).success).toBe(false);
    expect(contactFormConfigSchema.safeParse(config({ sectionId: 'Bad Id' })).success).toBe(false);
  });

  it('accepts the app on and off with its settings kept', () => {
    expect(accepted(withApp())).toBe(true);
    expect(accepted(withApp({}, false))).toBe(true);
    expect(accepted(withApp({ notify: false }))).toBe(true);
  });

  it('needs the host section to exist and to be a contact section', () => {
    expect(accepted(withApp({}, true, false))).toBe(false);
    expect(accepted(withApp({ sectionId: faq.id }))).toBe(false);
  });

  it('accepts a site with the section and no app', () => {
    expect(accepted({ ...base, sections: [...base.sections, contactSection()] })).toBe(true);
  });

  it('knows which section the enabled app hosts', () => {
    const on = siteSchema.parse(withApp());
    const off = siteSchema.parse(withApp({}, false));
    expect(hostsSection(on.apps, 'contact_form', HOST)).toBe(true);
    expect(hostsSection(on.apps, 'contact_form', faq.id)).toBe(false);
    expect(hostsSection(off.apps, 'contact_form', HOST)).toBe(false);
    expect(hostsSection(base.apps, 'contact_form', HOST)).toBe(false);
  });
});

describe('contact labels in the translation core', () => {
  const labelFields = (site: ReturnType<typeof siteSchema.parse>) =>
    collectFields(site, []).filter((entry) => entry.id.startsWith(`s.${HOST}.`));

  it('collects the title, the button and every label with their limits', () => {
    const fields = labelFields(siteSchema.parse(withApp()));
    expect(fields.map((entry) => [entry.id, entry.text, entry.kind])).toEqual([
      [`s.${HOST}.c.title`, 'Talk to us', 'line'],
      [`s.${HOST}.c.button`, 'Send', 'line'],
      [`s.${HOST}.i.${FIELDS[0]?.id ?? ''}.label`, 'Name', 'line'],
      [`s.${HOST}.i.${FIELDS[1]?.id ?? ''}.label`, 'E-mail', 'line'],
      [`s.${HOST}.i.${FIELDS[2]?.id ?? ''}.label`, 'Message', 'line'],
    ]);
  });

  it('never collects the field type or the required flag', () => {
    const texts = labelFields(siteSchema.parse(withApp())).map((entry) => entry.text);
    expect(texts).not.toContain('email');
    expect(texts).not.toContain('long_text');
  });

  it('collects nothing while the app is off or the section is not the one it hosts', () => {
    expect(labelFields(siteSchema.parse(withApp({}, false)))).toEqual([]);
    const noApp = siteSchema.parse({ ...base, sections: [...base.sections, contactSection()] });
    expect(labelFields(noApp)).toEqual([]);
  });
});

describe('what counts as a published section', () => {
  const hiddenAll = siteSchema.parse({
    ...base,
    sections: base.sections.map((section) => ({ ...section, hidden: true })),
  });
  const only = (patch: object) =>
    siteSchema.parse({ ...hiddenAll, sections: [...hiddenAll.sections, contactSection(patch)] });

  it('counts a contact section only while the app is on and hosts it', () => {
    const on = siteSchema.parse({ ...only({}), apps: withApp().apps });
    const off = siteSchema.parse({ ...only({}), apps: withApp({}, false).apps });
    const section = on.sections.at(-1);

    expect(section?.type).toBe('contact');
    expect(section && isPublishedSection(on, section)).toBe(true);
    expect(section && isPublishedSection(off, section)).toBe(false);
    expect(hasVisibleSection(on)).toBe(true);
    expect(hasVisibleSection(off)).toBe(false);
    expect(hasVisibleSection(only({}))).toBe(false);
  });

  it('does not count a contact section the app does not host or one that is hidden', () => {
    const other = { ...only({}).sections.at(-1), id: 'contactsec2' };
    const hosted = siteSchema.parse({
      ...hiddenAll,
      sections: [...hiddenAll.sections, contactSection(), other],
      apps: withApp().apps,
    });
    const [mine, theirs] = hosted.sections.slice(-2);
    const hidden = siteSchema.parse({
      ...hosted,
      sections: hosted.sections.map((section) =>
        section.id === HOST ? { ...section, hidden: true } : section,
      ),
    });

    expect(mine && isPublishedSection(hosted, mine)).toBe(true);
    expect(theirs && isPublishedSection(hosted, theirs)).toBe(false);
    expect(hasVisibleSection(hidden)).toBe(false);
  });

  it('counts an ordinary visible section and not a hidden one', () => {
    const visible = base.sections.find((section) => section.type === 'faq');

    expect(visible && isPublishedSection(base, visible)).toBe(true);
    expect(visible && isPublishedSection(base, { ...visible, hidden: true })).toBe(false);
    expect(hasVisibleSection(base)).toBe(true);
    expect(hasVisibleSection(hiddenAll)).toBe(false);
  });

  it('keeps a page with a contact form and another visible section publishable', () => {
    const site = siteSchema.parse({
      ...hiddenAll,
      sections: [
        ...hiddenAll.sections.map((section) =>
          section.type === 'faq' ? { ...section, hidden: false } : section,
        ),
        contactSection(),
      ],
    });

    expect(hasVisibleSection(site)).toBe(true);
  });
});
