const FIRST_LETTER = 0xc0;

const LAST_LETTER = 0x17f;

const TAB = 9;

const NO_BREAK_SPACE = 0xa0;

export const foldText = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const NAME_SEARCH_WORD_MAX = 100;

export const nameWords = (text: string) => foldText(text).split(/\s+/u).filter(Boolean);

type FoldPair = readonly [string, string];

let cachedPairs: readonly FoldPair[] | undefined;

function foldPairs() {
  const pairs: FoldPair[] = [];
  for (let code = FIRST_LETTER; code <= LAST_LETTER; code += 1) {
    const form = String.fromCodePoint(code);
    const letter = foldText(form);
    if (Array.from(letter).length === 1 && letter !== form) pairs.push([form, letter]);
  }
  return pairs;
}

export function nameFoldPairs(): readonly FoldPair[] {
  cachedPairs ??= foldPairs();
  return cachedPairs;
}

export function nameKeyWords(text: string) {
  const spaced = text
    .normalize('NFC')
    .replaceAll(String.fromCodePoint(TAB), ' ')
    .replaceAll(String.fromCodePoint(NO_BREAK_SPACE), ' ');
  const lower = spaced.replace(/[A-Z]/gu, (letter) => letter.toLowerCase());
  const key = nameFoldPairs().reduce(
    (value, [form, letter]) => value.replaceAll(form, letter),
    lower,
  );
  return key.split(/\s+/u).filter(Boolean);
}
