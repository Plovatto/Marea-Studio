import type { Site } from '@marea/schema';
import { z } from 'zod';
import { applyToolCall } from './apply.ts';
import { findTool } from './registry.ts';
import type { ToolCall, ToolContext } from './types.ts';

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

const RULE_CHECKED = new Set(['apply_effect', 'set_style', 'add_decoration']);

const RULE_CHECKS = 4;

const ID_CHARS = 16;

const probeFor = (siteId: string): ToolContext => ({
  siteId,
  newId: () => crypto.randomUUID().replaceAll('-', '').slice(0, ID_CHARS),
  sectionDefaults: () => {
    throw new Error('the rule check never adds a section');
  },
});

const safePaths = (joined: string | undefined) =>
  (joined ?? '')
    .split(',')
    .filter(Boolean)
    .map((path) => safePath(path.split('.')));

export function ruleProblems(site: Site, calls: readonly ToolCall[], siteId: string): string[] {
  const probe = probeFor(siteId);
  let current = site;
  const problems: string[] = [];
  for (const call of calls.filter((entry) => RULE_CHECKED.has(entry.name)).slice(0, RULE_CHECKS)) {
    const result = applyToolCall({ site: current, rev: 0 }, call, probe);
    if (result.ok) current = result.patch.site;
    else if (result.code === 'ai.tool_rejected') {
      const where = safePaths(result.params.paths).join(' and ');
      const detail = where === '' ? '' : `: ${where}`;
      problems.push(`${call.name} breaks a rule of the page${detail}`);
    }
  }
  return problems;
}
