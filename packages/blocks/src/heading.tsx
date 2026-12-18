import { Text } from './text.tsx';

interface HeadingProps {
  content: Readonly<{ title?: string | undefined; subtitle?: string | undefined }>;
  hide: Readonly<{ titulo?: boolean | undefined; texto?: boolean | undefined }>;
}

export function Heading({ content, hide }: Readonly<HeadingProps>) {
  return (
    <>
      <Text
        as="h2"
        className="mb-title"
        value={content.title}
        hidden={hide.titulo}
        mark={{ field: 'title', part: 'titulo' }}
      />
      <Text
        as="p"
        className="mb-lead"
        value={content.subtitle}
        hidden={hide.texto}
        mark={{ field: 'subtitle', part: 'texto' }}
      />
    </>
  );
}
