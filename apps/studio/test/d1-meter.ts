import { DB } from './setup.ts';

type Method = (this: object, ...args: unknown[]) => Promise<unknown>;

interface Answer {
  results?: Record<string, unknown>[];
  meta?: { rows_read?: number; rows_written?: number };
}

function replace(target: object, name: string, build: (original: Method) => Method) {
  const original = Reflect.get(target, name) as Method;
  Reflect.set(target, name, build(original));
  return () => Reflect.set(target, name, original);
}

export async function metered(run: () => Promise<unknown>) {
  const cost = { written: 0, read: 0 };
  const add = (answers: unknown) => {
    for (const { meta } of [answers].flat() as Answer[]) {
      cost.written += meta?.rows_written ?? 0;
      cost.read += meta?.rows_read ?? 0;
    }
  };
  const statement = Object.getPrototypeOf(DB.prepare('select 1')) as object;
  const all = Reflect.get(statement, 'all') as Method;
  const counted = (original: Method): Method =>
    async function tapped(...args) {
      const answer = await original.apply(this, args);
      add(answer);
      return answer;
    };
  const restore = [
    replace(Object.getPrototypeOf(DB) as object, 'batch', counted),
    replace(statement, 'run', counted),
    replace(statement, 'all', counted),
    replace(
      statement,
      'raw',
      (original) =>
        async function rows(...args) {
          const text = String(Reflect.get(this, 'statement'));
          const answer = (await all.apply(this)) as Answer;
          add(answer);
          return /^\s*select/iu.test(text)
            ? original.apply(this, args)
            : (answer.results ?? []).map((row) => Object.values(row));
        },
    ),
  ];
  try {
    await run();
  } finally {
    for (const undo of restore) undo();
  }
  return cost;
}

export async function observed(run: () => Promise<unknown>) {
  const seen = { peak: 0, statements: [] as string[] };
  let open = 0;
  const watch = (original: Method): Method =>
    async function watched(...args) {
      seen.statements.push(String(Reflect.get(this, 'statement') ?? 'batch'));
      open += 1;
      seen.peak = Math.max(seen.peak, open);
      try {
        return await original.apply(this, args);
      } finally {
        open -= 1;
      }
    };
  const statement = Object.getPrototypeOf(DB.prepare('select 1')) as object;
  const restore = [
    replace(Object.getPrototypeOf(DB) as object, 'batch', watch),
    replace(statement, 'run', watch),
    replace(statement, 'all', watch),
    replace(statement, 'raw', watch),
  ];
  try {
    await run();
  } finally {
    for (const undo of restore) undo();
  }
  return seen;
}
