import { createRequestHandler, type ServerBuild } from 'react-router';

type GeneratedServerBuild = { [Key in keyof ServerBuild]: ServerBuild[Key] | undefined };

export function createWorker(build: () => Promise<GeneratedServerBuild>, mode: string) {
  const handle = createRequestHandler(build as () => Promise<ServerBuild>, mode);
  return { fetch: (request: Request) => handle(request) };
}
