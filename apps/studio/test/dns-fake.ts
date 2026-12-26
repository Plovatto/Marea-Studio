export const dns = {
  mode: 'ok' as 'ok' | 'down',
  records: new Map<string, string[]>(),
  calls: [] as string[],
};

export function resetDns() {
  dns.mode = 'ok';
  dns.records.clear();
  dns.calls.length = 0;
}

export function answerDns(url: URL) {
  const name = url.searchParams.get('name') ?? '';
  dns.calls.push(name);
  if (dns.mode === 'down') return Response.json({}, { status: 503 });
  const values = dns.records.get(name);
  if (!values) return Response.json({ Status: 3 });
  return Response.json({
    Status: 0,
    Answer: values.map((value) => ({ name, type: 16, TTL: 60, data: `"${value}"` })),
  });
}
