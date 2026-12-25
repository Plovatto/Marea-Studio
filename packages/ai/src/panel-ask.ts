import { z } from 'zod';
import type { ChainResult } from './chain.ts';
import { messageSchema } from './message.ts';
import { modelText } from './model-text.ts';
import { toolCalls, type ModelCaller, type ModelRequest, type Part } from './model.ts';
import { GENERATION_PROFILES } from './profiles.ts';
import { PANEL_TOOL, panelSystem, type PanelChoice } from './prompts/panel.ts';
import { askWithRepair, type Judgement } from './repair.ts';
import type { ExhaustionStore } from './store.ts';

export type PanelAskResult =
  | { ok: true; intent: string; model: string }
  | { ok: false; error: Extract<ChainResult, { ok: false }>['error'] | 'ai.answer_invalid' };

export interface PanelAskOptions {
  message: string;
  choices: readonly PanelChoice[];
  modules: readonly string[];
  call: ModelCaller;
  store: ExhaustionStore;
  signal?: AbortSignal | undefined;
}

function panelRequest(options: PanelAskOptions, message: string): ModelRequest {
  const ids = options.choices.map(({ id }) => id);
  return {
    task: 'panel_intent',
    system: panelSystem(options.choices),
    contents: [
      {
        role: 'user',
        parts: [
          modelText('Modules', JSON.stringify(options.modules)),
          modelText('Request', message),
        ],
      },
    ],
    tools: [
      {
        name: PANEL_TOOL,
        description: 'Pick the one id of the closed list that matches the request.',
        parametersJsonSchema: {
          type: 'object',
          properties: { intent: { type: 'string', enum: ids } },
          required: ['intent'],
          additionalProperties: false,
        },
      },
    ],
  };
}

function judgeIntent(ids: readonly string[], parts: readonly Part[]): Judgement<string> {
  const calls = toolCalls(parts);
  const [call] = calls;
  if (calls.length !== 1 || call?.name !== PANEL_TOOL) {
    return { problems: [`call ${PANEL_TOOL} exactly once and nothing else`] };
  }
  const args = z.strictObject({ intent: z.string() }).safeParse(call.args);
  const intent = args.success ? ids.find((id) => id === args.data.intent) : undefined;
  return intent === undefined
    ? { problems: [`intent must be one id of the list: ${ids.join(', ')}`] }
    : { value: intent, problems: [] };
}

export async function askPanel(options: PanelAskOptions): Promise<PanelAskResult> {
  const message = messageSchema.safeParse(options.message);
  if (!message.success) return { ok: false, error: 'ai.answer_invalid' };
  const ids = options.choices.map(({ id }) => id);
  const result = await askWithRepair(
    {
      kind: GENERATION_PROFILES.panel_intent.chain,
      call: options.call,
      store: options.store,
      signal: options.signal,
    },
    panelRequest(options, message.data),
    (parts) => judgeIntent(ids, parts),
  );
  return result.ok ? { ok: true, intent: result.value, model: result.model } : result;
}
