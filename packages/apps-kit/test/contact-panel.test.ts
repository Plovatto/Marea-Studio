import { describe, expect, it } from 'vitest';
import {
  contactMessageAction,
  contactMessageFields,
  publishedContactLabels,
  visibleModules,
} from '../src/index.ts';

const ID = '01890000-0000-7000-8000-000000000001';

const page = (items: unknown, enabled = true) => ({
  apps: { contact_form: { enabled, config: { sectionId: 'contactsec1', notify: true } } },
  sections: [{ id: 'contactsec1', type: 'contact', hidden: false, hide: {}, items }],
});

const FIELD = { id: 'field000001', label: 'Your name', type: 'name', required: true };

describe('contact module in the panel', () => {
  it('shows to the owner and the team, never to finance', () => {
    expect(visibleModules(page([FIELD]), 'owner')).toEqual(['contact']);
    expect(visibleModules(page([FIELD]), 'equipe')).toEqual(['contact']);
    expect(visibleModules(page([FIELD]), 'financeiro')).toEqual([]);
  });

  it('hides with the app off and stays for roles that may read it while messages exist', () => {
    expect(visibleModules(page([FIELD], false), 'owner')).toEqual([]);
    expect(visibleModules(page([FIELD], false), 'equipe', ['contact'])).toEqual(['contact']);
    expect(visibleModules(page([FIELD], false), 'financeiro', ['contact'])).toEqual([]);
  });
});

describe('contact field labels', () => {
  it('maps each field id to its label', () => {
    expect(
      publishedContactLabels(page([FIELD, { ...FIELD, id: 'field000002', label: 'Mail' }])),
    ).toEqual({
      field000001: 'Your name',
      field000002: 'Mail',
    });
  });

  it.each([null, 'text', {}, page('x'), page([{ id: 'a' }]), page([FIELD], false)])(
    'finds no label in %j',
    (value) => {
      expect(publishedContactLabels(value)).toEqual({});
    },
  );
});

describe('contact message action', () => {
  it('accepts marking as read or handled and deleting with confirmation', () => {
    expect(contactMessageAction.parse({ action: 'mark', messageId: ID, status: 'read' })).toEqual({
      action: 'mark',
      messageId: ID,
      status: 'read',
    });
    expect(
      contactMessageAction.safeParse({ action: 'mark', messageId: ID, status: 'handled' }).success,
    ).toBe(true);
    expect(
      contactMessageAction.safeParse({ action: 'delete', messageId: ID, confirm: true }).success,
    ).toBe(true);
  });

  it('lowercases the id', () => {
    const parsed = contactMessageAction.parse({
      action: 'mark',
      messageId: ID.toUpperCase(),
      status: 'read',
    });

    expect(parsed.messageId).toBe(ID);
  });

  it.each([
    { action: 'mark', messageId: ID, status: 'new' },
    { action: 'mark', messageId: ID },
    { action: 'mark', messageId: 'x', status: 'read' },
    { action: 'delete', messageId: ID },
    { action: 'delete', messageId: ID, confirm: false },
    { action: 'delete', messageId: ID, confirm: true, extra: 1 },
    { action: 'other', messageId: ID },
    {},
  ])('refuses %j', (input) => {
    expect(contactMessageAction.safeParse(input).success).toBe(false);
  });
});

describe('stored answers', () => {
  it('accepts a map of text and refuses anything else', () => {
    expect(contactMessageFields.safeParse({ a: 'x', b: '' }).success).toBe(true);
    expect(contactMessageFields.safeParse({ a: 1 }).success).toBe(false);
    expect(contactMessageFields.safeParse([]).success).toBe(false);
  });
});
