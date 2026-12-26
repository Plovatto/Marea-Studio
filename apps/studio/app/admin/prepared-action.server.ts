import {
  firstDueDate,
  listPlanChoices,
  matchPeople,
  MAX_CHOICES,
  mayManagePlans,
  type ActionIntent,
  type Prepared,
} from '@marea/apps-kit';
import { findPanelPeople, listOverdueChargesOf, listPersonNames, readPanelPerson } from '@marea/db';
import { NAME_SEARCH_WORD_MAX, nameKeyWords } from '@marea/schema';
import { scopeOf } from './panel.server.ts';

const CANDIDATES = 50;

const MAX_WORDS = 10;

const RECENT_ROWS = 1000;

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

const rankedIds = (people: readonly { id: string; name: string }[], typed: string) =>
  matchPeople(people, typed)
    .slice(0, MAX_CHOICES + 1)
    .map(({ id }) => id);

export async function findPersonIds(
  { siteId, role }: PreparingPanel,
  search: string | undefined,
): Promise<string[]> {
  const typed = search ?? '';
  const words = nameKeyWords(typed).slice(0, MAX_WORDS);
  if (!mayManagePlans(role) || words.length === 0) return [];
  if (words.some((word) => word.length > NAME_SEARCH_WORD_MAX)) return [];
  const scope = scopeOf();
  const [indexed, recent] = await Promise.all([
    findPanelPeople(scope, siteId, words, CANDIDATES),
    listPersonNames(scope, siteId, RECENT_ROWS),
  ]);
  const known = new Set(recent.map(({ id }) => id));
  const extra = indexed
    .filter(({ id }) => !known.has(id))
    .map(({ id, nameKey }) => ({ id, name: nameKey ?? '' }));
  return rankedIds([...recent, ...extra], typed);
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
