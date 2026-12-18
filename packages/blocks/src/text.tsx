import { useMarks, type Mark } from './marks.tsx';

interface TextProps {
  as: 'h1' | 'h2' | 'h3' | 'p' | 'span';
  className?: string;
  value: string | undefined;
  hidden?: boolean | undefined;
  mark?: Mark;
}

export function Text({ as: Tag, className, value, hidden, mark }: Readonly<TextProps>) {
  const marks = useMarks(mark);
  return value && !hidden ? (
    <Tag className={className} {...marks}>
      {value}
    </Tag>
  ) : null;
}
