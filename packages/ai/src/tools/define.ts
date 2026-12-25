import type { Site, StyleTarget } from '@marea/schema';
import type { z } from 'zod';
import type { Section, ToolContext, ToolErrorCode } from './types.ts';

type Attempt =
  | { candidate: unknown; replaced?: readonly StyleTarget[] }
  | {
      code: Extract<
        ToolErrorCode,
        'ai.tool_args_invalid' | 'ai.tool_target_missing' | 'ai.tool_rejected'
      >;
      paths?: string[];
    };

interface ToolSpec<Schema extends z.ZodObject> {
  name: string;
  description: string;
  args: Schema;
  apply(site: Site, args: z.output<Schema>, ctx: ToolContext): Attempt;
}

type Outcome =
  | Exclude<Attempt, { candidate: unknown }>
  | { candidate: unknown; args: unknown; replaced?: readonly StyleTarget[] };

export interface Tool {
  name: string;
  description: string;
  args: z.ZodObject;
  run(site: Site, raw: unknown, ctx: ToolContext): Outcome;
}

export function issuePaths(error: z.ZodError): string[] {
  const paths = error.issues.flatMap((issue) =>
    issue.code === 'unrecognized_keys' ? [[...issue.path, '?']] : [issue.path],
  );
  return [...new Set(paths.map((path) => (path.length === 0 ? '$' : path.map(String).join('.'))))];
}

export function defineTool<Schema extends z.ZodObject>(spec: ToolSpec<Schema>): Tool {
  return {
    name: spec.name,
    description: spec.description,
    args: spec.args,
    run(site, raw, ctx) {
      const parsed = spec.args.safeParse(raw);
      if (parsed.success) {
        const attempt = spec.apply(site, parsed.data, ctx);
        return 'candidate' in attempt ? { ...attempt, args: parsed.data } : attempt;
      }
      return { code: 'ai.tool_args_invalid', paths: issuePaths(parsed.error) };
    },
  };
}

export const MISSING: Attempt = { code: 'ai.tool_target_missing' };

export const REJECTED: Attempt = { code: 'ai.tool_rejected' };

export const hasAnyValue = (value: object) =>
  Object.values(value).some((entry) => entry !== undefined);

export const definedOnly = (value: object): Record<string, unknown> =>
  Object.fromEntries(Object.entries(value).filter(([, entry]) => entry !== undefined));

export function withSection(
  site: Site,
  sectionId: string,
  update: (section: Section) => unknown,
): Attempt {
  const target = site.sections.find((section) => section.id === sectionId);
  if (!target) return MISSING;
  const updated = update(target);
  if (updated === undefined) return MISSING;
  const sections = site.sections.map((section) => (section === target ? updated : section));
  return { candidate: { ...site, sections } };
}

export function insertionIndex(
  list: readonly { id: string }[],
  afterId: string | undefined,
): number | undefined {
  if (afterId === undefined) return list.length;
  const index = list.findIndex((entry) => entry.id === afterId);
  return index === -1 ? undefined : index + 1;
}
