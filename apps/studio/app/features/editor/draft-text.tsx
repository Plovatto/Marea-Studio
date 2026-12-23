import { plainText } from '@marea/schema';
import { Field, TextArea } from '@marea/ui';
import { useState } from 'react';
import type { z } from 'zod';

export function useDraft(value: string) {
  const [state, setState] = useState<{ draft: string | null; seen: string }>({
    draft: null,
    seen: value,
  });
  if (state.seen !== value) setState({ draft: null, seen: value });
  const draft = state.seen === value ? state.draft : null;
  return {
    draft,
    type: (typed: string, expected: string) => {
      setState({ draft: typed, seen: expected });
    },
    clear: () => {
      setState({ draft: null, seen: value });
    },
  };
}

interface DraftTextProps {
  rule: z.ZodType<string>;
  multiline: boolean;
  label: string;
  hint?: string | undefined;
  error: string;
  value: string;
  normalize?: (typed: string) => string;
  onCommit: (text: string) => void;
  onDone: () => void;
}

export function DraftText({
  rule,
  multiline,
  label,
  hint,
  error,
  value,
  normalize = (typed) => typed,
  onCommit,
  onDone,
}: Readonly<DraftTextProps>) {
  const { draft, type, clear } = useDraft(value);
  const check = (typed: string) => rule.safeParse(plainText(normalize(typed), multiline));
  const invalid = draft !== null && !check(draft).success;
  const shared = {
    label,
    hint,
    error: invalid ? error : undefined,
    value: draft ?? value,
    onChange: (event: { target: { value: string } }) => {
      const parsed = check(event.target.value);
      type(event.target.value, parsed.success ? parsed.data : value);
      if (parsed.success) onCommit(parsed.data);
    },
    onBlur: () => {
      if (!invalid) clear();
      onDone();
    },
  };
  return multiline ? <TextArea {...shared} rows={4} /> : <Field {...shared} />;
}
