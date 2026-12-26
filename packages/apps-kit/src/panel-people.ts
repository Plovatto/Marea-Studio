import { nameWords } from '@marea/schema';

export function matchPeople<Person extends Readonly<{ name: string }>>(
  people: readonly Person[],
  search: string,
): Person[] {
  const wanted = nameWords(search);
  if (wanted.length === 0) return [];
  const typed = wanted.join(' ');
  const found = people.flatMap((person) => {
    const words = nameWords(person.name);
    const matches = wanted.every((word) => words.some((candidate) => candidate.startsWith(word)));
    return matches ? [{ person, exact: words.join(' ') === typed }] : [];
  });
  return [...found.filter(({ exact }) => exact), ...found.filter(({ exact }) => !exact)].map(
    ({ person }) => person,
  );
}
