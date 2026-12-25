const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const wordsOf = (text: string) => fold(text).split(/\s+/u).filter(Boolean);

export function matchPeople<Person extends Readonly<{ name: string }>>(
  people: readonly Person[],
  search: string,
): Person[] {
  const wanted = wordsOf(search);
  if (wanted.length === 0) return [];
  const typed = wanted.join(' ');
  const found = people.flatMap((person) => {
    const words = wordsOf(person.name);
    const matches = wanted.every((word) => words.some((candidate) => candidate.startsWith(word)));
    return matches ? [{ person, exact: words.join(' ') === typed }] : [];
  });
  return [...found.filter(({ exact }) => exact), ...found.filter(({ exact }) => !exact)].map(
    ({ person }) => person,
  );
}
