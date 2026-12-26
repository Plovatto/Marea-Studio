import { sha256Hex } from '@marea/worker-kit';

const GROUPS = 8;
const NETWORK_GROUPS = 4;

const groupsOf = (part: string) => (part === '' ? [] : part.split(':'));

const plain = (group: string) => group.toLowerCase().replace(/^0+(?=.)/u, '');

export const ipOf = (request: Request): string =>
  request.headers.get('cf-connecting-ip') ?? 'unknown';

export function sourceOf(ip: string): string {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head = '', tail] = ip.split('::');
  const start = groupsOf(head);
  const end = groupsOf(tail ?? '');
  const gap = tail === undefined ? 0 : Math.max(0, GROUPS - start.length - end.length);
  const groups = [...start, ...Array.from({ length: gap }, () => '0'), ...end];
  return `${groups.slice(0, NETWORK_GROUPS).map(plain).join(':')}::/64`;
}

export const sourceKeyOf = (request: Request): Promise<string> =>
  sha256Hex(sourceOf(ipOf(request)));
