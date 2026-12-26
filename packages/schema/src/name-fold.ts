const FIRST_LETTER = 0xc0;

const LAST_LETTER = 0x17f;

const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const nameWords = (text: string) => fold(text).split(/\s+/u).filter(Boolean);

function foldPairs() {
  const pairs: (readonly [string, string])[] = [];
  for (let code = FIRST_LETTER; code <= LAST_LETTER; code += 1) {
    const form = String.fromCodePoint(code);
    const letter = fold(form);
    if (Array.from(letter).length === 1 && letter !== form) pairs.push([form, letter]);
  }
  return pairs;
}

export const NAME_FOLD_PAIRS = foldPairs();
