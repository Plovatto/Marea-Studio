import type { Offset } from '@marea/schema';
import { hostsSection } from '@marea/schema/values';
import { useContext, type ReactNode } from 'react';
import { ActionLink } from './action-link.tsx';
import { Heading } from './heading.tsx';
import { SubscribeFrame } from './subscribe-frame.ts';

type HostsArgs = Parameters<typeof hostsSection>;

interface HostedSectionProps {
  section: Readonly<{
    id: string;
    content: Readonly<{ title?: string | undefined; subtitle?: string | undefined }>;
    hide: Readonly<{
      titulo?: boolean | undefined;
      texto?: boolean | undefined;
      itens?: boolean | undefined;
    }>;
    offsets: Readonly<{ titulo?: Offset | undefined; texto?: Offset | undefined }>;
  }>;
  apps: HostsArgs[0] | undefined;
  app: HostsArgs[1];
  preview: ReactNode;
  live: (frame: string) => ReactNode;
}

export function HostedSection({ section, apps, app, preview, live }: Readonly<HostedSectionProps>) {
  const { content, hide, offsets, id } = section;
  const hosted = apps !== undefined && hostsSection(apps, app, id);
  const frame = useContext(SubscribeFrame);
  let body: ReactNode = null;
  if (hosted && !hide.itens) body = frame === undefined ? preview : live(frame);
  return (
    <div className="mb-stack">
      <Heading content={content} hide={hide} offsets={offsets} />
      {body}
    </div>
  );
}

interface PreviewActionProps {
  text: string | undefined;
  theme: Parameters<typeof ActionLink>[0]['theme'];
}

export function PreviewAction({ text, theme }: Readonly<PreviewActionProps>) {
  return (
    <div className="mb-actions">
      <ActionLink
        text={text}
        target={undefined}
        look={theme.button}
        theme={theme}
        still
        mark={{ field: 'button', focusable: false }}
      />
    </div>
  );
}
