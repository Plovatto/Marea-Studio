import type { ToolDeclaration } from '../model.ts';
import type { ToolCall } from '../tools/types.ts';
import { issueHints } from '../tools/hints.ts';
import declarations from './declarations.json';
import { talkSchema, type Talk, type TalkTool } from './schemas.ts';

export const talkTools = (...names: readonly TalkTool[]): readonly ToolDeclaration[] =>
  declarations.filter((tool) => names.some((name) => name === tool.name));

interface Conversation {
  calls: ToolCall[];
  mayChange: boolean;
  talk: Talk | null;
  problems: string[];
}

export function splitTalk(asked: readonly ToolCall[], offered: readonly TalkTool[]): Conversation {
  const isTalk = (call: ToolCall) => offered.some((name) => name === call.name);
  const calls = asked.filter((call) => !isTalk(call));
  const said = asked.find(isTalk);
  const mayChange = asked.every((call) => !isTalk(call) || call.name === 'cannot_do');
  if (!said) return { calls, mayChange, talk: null, problems: [] };
  const args = typeof said.args === 'object' ? said.args : {};
  const parsed = talkSchema.safeParse({ ...args, kind: said.name });
  return parsed.success
    ? { calls, mayChange, talk: parsed.data, problems: [] }
    : { calls, mayChange, talk: null, problems: issueHints(said.name, parsed.error) };
}
