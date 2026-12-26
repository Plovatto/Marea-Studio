import {
  firstDueDate,
  listPlanChoices,
  matchPeople,
  MAX_CHOICES,
  mayManagePlans,
  type ActionIntent,
  type Prepared,
} from '@marea/apps-kit';
import { findPanelPeople, listOverdueChargesOf, readPanelPerson } from '@marea/db';
import { nameWords } from '@marea/schema';
import { scopeOf } from './panel.server.ts';

const CANDIDATES = 50;

const MAX_WORDS = 10;

export interface PreparingPanel {
  siteId: string;
  role: string;
  published: unknown;
}

type Row = NonNullable<Awaited<ReturnType<typeof readPanelPerson>>>;

const personOf = ({ id, name, email }: Row) => ({ id, name, email });

async function cardFor(
  { siteId, published }: PreparingPanel,
  intent: ActionIntent,
  row: Row,
): Promise<Prepared> {
  const person = personOf(row);
  const nothing = { kind: 'nothing', person } as const;
  if (intent === 'action_charge_again') {
    const overdue = await listOverdueChargesOf(scopeOf(), siteId, row.id);
    const [charge] = overdue;
    return charge && overdue.length === 1 ? { kind: 'charge_again', person, ...charge } : nothing;
  }
  if (row.status === 'canceled') return nothing;
  switch (intent) {
    case 'action_extra_days':
      return { kind: 'extra_days', person, from: row.openDueDate ?? firstDueDate(Date.now(), 0) };
    case 'action_change_plan': {
      const choices = listPlanChoices(published);
      return choices.length > 0 ? { kind: 'change_plan', person, choices } : nothing;
    }
    case 'action_cancel':
      return { kind: 'cancel', person };
  }
}

export async function findPersonIds(
  { siteId, role }: PreparingPanel,
  search: string | undefined,
): Promise<string[]> {
  const typed = search ?? '';
  const words = nameWords(typed).slice(0, MAX_WORDS);
  if (!mayManagePlans(role) || words.length === 0) return [];
  const rows = await findPanelPeople(scopeOf(), siteId, words, CANDIDATES);
  return matchPeople(
    rows.map(({ id, nameKey }) => ({ id, name: nameKey ?? '' })),
    typed,
  )
    .slice(0, MAX_CHOICES + 1)
    .map(({ id }) => id);
}

export async function prepareFor(
  panel: PreparingPanel,
  intent: ActionIntent,
  ids: readonly string[],
): Promise<Prepared> {
  if (!mayManagePlans(panel.role)) return { kind: 'forbidden' };
  if (ids.length > MAX_CHOICES) return { kind: 'crowded' };
  const found = await Promise.all(ids.map((id) => readPanelPerson(scopeOf(), panel.siteId, id)));
  const rows = found.filter((row) => row !== undefined);
  const [only] = rows;
  if (!only) return { kind: 'missing' };
  if (rows.length > 1) return { kind: 'choose', people: rows.map(personOf) };
  return cardFor(panel, intent, only);
}
