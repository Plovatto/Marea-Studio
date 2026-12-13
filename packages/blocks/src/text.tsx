interface TextProps {
  as: 'h1' | 'h2' | 'p' | 'span';
  className: string;
  value: string | undefined;
  hidden?: boolean | undefined;
}

export function Text({ as: Tag, className, value, hidden }: Readonly<TextProps>) {
  return value && !hidden ? <Tag className={className}>{value}</Tag> : null;
}
