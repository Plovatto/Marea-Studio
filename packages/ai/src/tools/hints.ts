import { sectionSchema, siteRulesHold, type Site } from '@marea/schema';
import { z } from 'zod';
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

const RULE_CHECKED = new Set(['apply_effect', 'set_style', 'add_decoration', 'remove_decoration']);

const RULE_CHECKS = 4;

const PATHS_SHOWN = 4;

const PROBE: ToolContext = {
  siteId: 'probe',
  newId: () => crypto.randomUUID().replaceAll('-', '').slice(0, 16),
  sectionDefaults: () => {
    throw new Error('the rule check never adds a section');
  },
};

const touchedSchema = z.object({ sectionId: z.string() });

const candidateSchema = z.object({ sections: z.array(z.object({ id: z.string() }).loose()) });

const refusedBy = (name: string, error?: z.ZodError) => {
  const paths = [...new Set((error?.issues ?? []).map((issue) => safePath(issue.path)))];
  const where = paths.slice(0, PATHS_SHOWN).join(' and ');
  const detail = where === '' ? '' : `: ${where}`;
  return `${name} breaks a rule of the page${detail}`;
};

export function ruleProblems(site: Site, calls: readonly ToolCall[]): string[] {
  let current = site;
  const problems: string[] = [];
  for (const call of calls.filter((entry) => RULE_CHECKED.has(entry.name)).slice(0, RULE_CHECKS)) {
    const tool = findTool(call.name);
    const sectionId = touchedSchema.safeParse(call.args).data?.sectionId;
    if (!tool || sectionId === undefined) continue;
    const outcome = tool.run(current, call.args, PROBE);
    if ('code' in outcome) {
      if (outcome.code === 'ai.tool_rejected') problems.push(refusedBy(call.name));
      continue;
    }
    const entry = candidateSchema
      .safeParse(outcome.candidate)
      .data?.sections.find((section) => section.id === sectionId);
    const checked = sectionSchema.safeParse(entry);
    if (!checked.success) {
      problems.push(refusedBy(call.name, checked.error));
      continue;
    }
    const next = {
      ...current,
      sections: current.sections.map((section) =>
        section.id === sectionId ? checked.data : section,
      ),
    };
    if (siteRulesHold(next)) current = next;
    else problems.push(refusedBy(call.name));
  }
  return problems;
}
