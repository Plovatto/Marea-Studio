import type { Offset } from '@marea/schema';
import { useMarks, type Mark } from './marks.tsx';
import { moved } from './offsets.ts';

interface TextProps {
  as: 'h1' | 'h2' | 'h3' | 'p' | 'span';
  className?: string;
  value: string | undefined;
  hidden?: boolean | undefined;
  mark?: Mark;
  offset?: Offset | undefined;
}

export function Text({ as: Tag, className, value, hidden, mark, offset }: Readonly<TextProps>) {
  const marks = useMarks(mark);
  return value && !hidden ? (
    <Tag className={className} {...marks} {...moved(offset)}>
      {value}
    </Tag>
  ) : null;
}
