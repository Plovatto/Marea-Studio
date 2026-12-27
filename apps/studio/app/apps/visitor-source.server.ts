import { consumeDailyLimit } from '@marea/db';
import { sha256Hex } from '@marea/worker-kit';

const GROUPS = 8;
const NETWORK_GROUPS = 4;
const SITE_GROUPS = 3;

const groupsOf = (part: string) => (part === '' ? [] : part.split(':'));

const plain = (group: string) => group.toLowerCase().replace(/^0+(?=.)/u, '');

export const ipOf = (request: Request): string =>
  request.headers.get('cf-connecting-ip') ?? 'unknown';

function groupsAt(ip: string, count: number, width: number): string | undefined {
  if (!ip.includes(':') || ip.includes('.')) return undefined;
  const [head = '', tail] = ip.split('::');
  const start = groupsOf(head);
  const end = groupsOf(tail ?? '');
  const gap = tail === undefined ? 0 : Math.max(0, GROUPS - start.length - end.length);
  const groups = [...start, ...Array.from({ length: gap }, () => '0'), ...end];
  return `${groups.slice(0, count).map(plain).join(':')}::/${String(width)}`;
}

export const sourceOf = (ip: string): string => groupsAt(ip, NETWORK_GROUPS, 64) ?? ip;

export const networkOf = (ip: string): string => groupsAt(ip, SITE_GROUPS, 48) ?? ip;

export const sourceKeyOf = (request: Request): Promise<string> =>
  sha256Hex(sourceOf(ipOf(request)));

export type SourceCap = 'source' | 'network';

interface SourceDay {
  d1: D1Database;
  request: Request;
  now: number;
  scope: string;
  perSource: number;
  perNetwork: number;
}

export async function spendSourceDay(rule: SourceDay): Promise<SourceCap | undefined> {
  const ip = ipOf(rule.request);
  const { d1, now, scope } = rule;
  const source = sourceOf(ip);
  const spent = await consumeDailyLimit(d1, {
    key: `${scope}:ip:${await sha256Hex(source)}`,
    max: rule.perSource,
    now,
  });
  if (!spent) return 'source';
  const network = networkOf(ip);
  if (network === source) return undefined;
  const wider = await consumeDailyLimit(d1, {
    key: `${scope}:net:${await sha256Hex(network)}`,
    max: rule.perNetwork,
    now,
  });
  return wider ? undefined : 'network';
}
