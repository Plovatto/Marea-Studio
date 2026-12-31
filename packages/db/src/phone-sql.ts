import { sql } from 'drizzle-orm';

const SEPARATORS = [' ', '+', '(', ')', '.', '-'] as const;

export const withoutPhoneSeparators = (column: 'phone' | 'answers') =>
  sql.raw(
    SEPARATORS.reduce<string>(
      (expression, separator) => `replace(${expression}, '${separator}', '')`,
      column,
    ),
  );
