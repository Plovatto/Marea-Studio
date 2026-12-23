import type { Site } from '@marea/schema';
import { z } from 'zod';
import { findTool } from './registry.ts';
import type { ToolCall } from './types.ts';

const SAFE_SEGMENT = /^\w{1,40}$/u;

const safePath = (path: readonly PropertyKey[]) =>
  path
    .map(String)
    .map((segment) => (SAFE_SEGMENT.test(segment) ? segment : '?'))
    .join('.');

function reasonOf(issue: z.core.$ZodIssue): string {
  switch (issue.code) {
    case 'custom':
      return issue.message;
    case 'too_big':
      return `must be at most ${String(issue.maximum)}`;
    case 'too_small':
      return `must be at least ${String(issue.minimum)}`;
    case 'invalid_type':
      return `must be ${issue.expected}`;
    case 'unrecognized_keys':
      return 'has a field that does not exist';
    default:
      return 'is not an allowed value';
  }
}

export const issueHints = (scope: string, error: z.ZodError): string[] =>
  error.issues.map(
    (issue) => `${[scope, safePath(issue.path)].filter(Boolean).join('.')} ${reasonOf(issue)}`,
  );

const targetSchema = z.object({ sectionId: z.string().optional(), itemId: z.string().optional() });

function missingTarget(site: Site, args: unknown): string | undefined {
  const { sectionId, itemId } = targetSchema.safeParse(args).data ?? {};
  if (sectionId === undefined) return undefined;
  const section = site.sections.find((entry) => entry.id === sectionId);
  if (!section) return 'sectionId is not a section of the page';
  if (itemId === undefined || section.items.some((item) => item.id === itemId)) return undefined;
  return 'itemId is not an item of that section';
}

export function callProblems(site: Site, call: ToolCall): string[] {
  const tool = findTool(call.name);
  if (!tool) return [];
  const parsed = tool.args.safeParse(call.args);
  if (!parsed.success) return issueHints(tool.name, parsed.error);
  const missing = missingTarget(site, call.args);
  return missing === undefined ? [] : [`${tool.name}: ${missing}`];
}
