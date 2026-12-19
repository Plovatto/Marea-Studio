import type { Offset } from '@marea/schema';
import { Text } from './text.tsx';

interface HeadingProps {
  content: Readonly<{ title?: string | undefined; subtitle?: string | undefined }>;
  hide: Readonly<{ titulo?: boolean | undefined; texto?: boolean | undefined }>;
  offsets: Readonly<{ titulo?: Offset | undefined; texto?: Offset | undefined }>;
}

export function Heading({ content, hide, offsets }: Readonly<HeadingProps>) {
  return (
    <>
      <Text
        as="h2"
        className="mb-title"
        value={content.title}
        hidden={hide.titulo}
        mark={{ field: 'title', part: 'titulo' }}
        offset={offsets.titulo}
      />
      <Text
        as="p"
        className="mb-lead"
        value={content.subtitle}
        hidden={hide.texto}
        mark={{ field: 'subtitle', part: 'texto' }}
        offset={offsets.texto}
      />
    </>
  );
}
