export const dns = {
  mode: 'ok' as 'ok' | 'down' | 'servfail' | 'garbled',
  records: new Map<string, string[]>(),
  cnames: new Map<string, string>(),
  calls: [] as { name: string; type: string }[],
};

export function resetDns() {
  dns.mode = 'ok';
  dns.records.clear();
  dns.cnames.clear();
  dns.calls.length = 0;
}

const TXT = 16;
const CNAME = 5;
const TYPES: Record<string, number> = { TXT, CNAME };

export function answerDns(url: URL) {
  const name = url.searchParams.get('name') ?? '';
  const type = url.searchParams.get('type') ?? '';
  dns.calls.push({ name, type });
  if (dns.mode === 'down') return Response.json({}, { status: 503 });
  if (dns.mode === 'garbled') return new Response('not json', { status: 200 });
  if (dns.mode === 'servfail') return Response.json({ Status: 2 });
  const wanted = TYPES[type];
  const target = dns.cnames.get(name);
  const answers = [
    ...(target ? [{ name, type: CNAME, TTL: 60, data: `${target}.` }] : []),
    ...(wanted === TXT
      ? (dns.records.get(target ?? name) ?? []).map((value) => ({
          name: target ?? name,
          type: TXT,
          TTL: 60,
          data: value,
        }))
      : []),
  ];
  if (answers.length === 0) return Response.json({ Status: 3 });
  return Response.json({ Status: 0, Answer: answers });
}
