import {
  applyToolCall,
  type AssistDepth,
  type Clarified,
  type Talk,
  type ToolCall,
  type ToolContext,
} from '@marea/ai/browser';
import {
  createTranslator,
  translateError,
  assistant,
  elementStyle,
  type ErrorCode,
  type Locale,
} from '@marea/i18n';
import {
  LIMITS,
  roomForMare,
  type CustomStyleKind,
  type Site,
  type StyleTarget,
} from '@marea/schema';
import { useEffect, useRef, useState } from 'react';
import type { PostFailure } from '../../../lib/post-json.ts';
import { createSection, newSectionId } from '../../../lib/sections.ts';
import type { AiUsage } from '../../../components/ai-meter.tsx';
import type { Assist, AssistRequest } from './assist.ts';
import type { EditorStore } from '../shared/index.ts';
import { talkText } from './talk-text.ts';

const t = createTranslator(assistant);
const part = createTranslator(elementStyle);

const PART_KEYS = {
  section: 'partSection',
  background: 'partBackground',
  card: 'partCard',
  button: 'partButton',
  title: 'partTitle',
  image: 'partImage',
} as const satisfies Record<StyleTarget, string>;

const STEP_MS = 700;
const NBSP = String.fromCharCode(160);

const ACTION_KEYS = {
  set_theme: 'actionTheme',
  set_meta: 'actionMeta',
  update_text: 'actionText',
  add_section: 'actionAddSection',
  move_section: 'actionMoveSection',
  set_section_hidden: 'actionHideSection',
  set_variant: 'actionVariant',
  add_item: 'actionAddItem',
  update_item: 'actionUpdateItem',
  remove_item: 'actionRemoveItem',
  set_background: 'actionBackground',
  set_animation: 'actionAnimation',
  create_custom_style: 'actionCustomStyle',
  apply_effect: 'actionApplyEffect',
  set_style: 'actionSetStyle',
  add_decoration: 'actionAddDecoration',
  remove_decoration: 'actionRemoveDecoration',
} as const;

const TALK_STATUS = {
  answer_help: 'answered',
  ask_clarification: 'asked',
  cannot_do: 'cannot',
} as const satisfies Record<Talk['kind'], string>;

const isKnown = (name: string): name is keyof typeof ACTION_KEYS =>
  Object.hasOwn(ACTION_KEYS, name);

export interface AssistantView {
  busy: boolean;
  status: string;
  error: ErrorCode | null;
  reply: string | null;
  talk: Talk | null;
  request: string;
  notes: readonly string[];
  steps: readonly string[];
  applied: Site | null;
  style: CustomStyleKind | null;
}

const IDLE: AssistantView = {
  busy: false,
  status: '',
  error: null,
  reply: null,
  talk: null,
  request: '',
  notes: [],
  steps: [],
  applied: null,
  style: null,
};

interface Run {
  cancelled: boolean;
  applied: number;
  before: Site | null;
  replaced: Set<StyleTarget>;
  question: Talk | null;
}

interface Choice {
  message: string;
  clarified: Clarified;
  question: Talk;
}

interface AssistantOptions {
  store: EditorStore;
  locale: Locale;
  siteId: string;
  usage: AiUsage;
  send: Assist;
  settle: () => Promise<number | undefined>;
  announce: (message: string) => void;
}

interface DirectRequest {
  style?: CustomStyleKind;
  choice?: Choice;
  message: string;
  sectionId?: string | undefined;
}

const replacedNotes = (locale: Locale, replaced: ReadonlySet<StyleTarget>) =>
  replaced.size === 0
    ? []
    : [
        t(locale, 'effectReplaced', {
          parts: [...replaced].map((target) => part(locale, PART_KEYS[target])).join(', '),
        }),
      ];

interface Asked {
  rev: number;
  message: string;
  style?: CustomStyleKind | undefined;
  clarified?: Clarified | undefined;
  depth: AssistDepth;
}

const requestOf = ({ rev, message, style, clarified, depth }: Asked) => ({
  rev,
  message,
  ...(style && { style }),
  ...(clarified && { clarified }),
  ...(!style && depth === 'redesign' && { depth }),
});

const pause = () => new Promise((resolve) => setTimeout(resolve, STEP_MS));

const isCancelled = (run: Run) => run.cancelled;

const toolContext = (siteId: string, site: Site): ToolContext => ({
  siteId,
  newId: newSectionId,
  sectionDefaults: (type) => createSection(type, newSectionId(), site.i18n.main),
});

function aimedAt(call: ToolCall, site: Site, sectionId: string | undefined): ToolCall {
  if (sectionId === undefined || typeof call.args !== 'object' || call.args === null) return call;
  const target = site.sections.find((section) => section.id === sectionId)?.id;
  return { ...call, args: { ...call.args, sectionId: target } };
}

function leftUnapplied(site: Site, sectionId: string | undefined) {
  if (!site.sections.some((section) => section.id === sectionId) || !sectionId) return false;
  const saved = site.customStyles.backgrounds.at(-1);
  return saved?.background.type === 'mare' && !roomForMare(site, sectionId);
}

function endingKey(
  site: Site,
  sectionId: string | undefined,
  saved: boolean,
  ending: ReturnType<typeof endedAs>,
) {
  if (!saved) return ending;
  return leftUnapplied(site, sectionId) ? 'savedNotApplied' : 'savedToCatalog';
}

type Ending = 'done' | 'stopped';

const endedAs = (ending: Ending, talk: Talk | null, calls: readonly ToolCall[]) =>
  talk !== null && calls.length === 0 ? TALK_STATUS[talk.kind] : ending;

const choiceFor = (choice: Choice | null, text: string) =>
  choice?.message === text ? choice : undefined;

const isAnswered = (ending: Ending, talk: Talk | null) =>
  ending === 'done' && talk?.kind !== 'ask_clarification';

function touchedSection(before: Site, after: Site, args: unknown) {
  const known = new Set(before.sections.map((section) => section.id));
  const added = after.sections.find((section) => !known.has(section.id));
  if (added) return added.id;
  const target = typeof args === 'object' && args && 'sectionId' in args ? args.sectionId : null;
  return after.sections.find((section) => section.id === target)?.id;
}

export function useAssistant(options: AssistantOptions) {
  const { store, locale, siteId, send, settle, announce } = options;
  const [view, setView] = useState(IDLE);
  const [message, setMessage] = useState('');
  const [usage, setUsage] = useState(options.usage);
  const run = useRef<Run>(null);
  const unanswered = useRef<{
    key: string;
    requestId: string;
  }>(null);
  const chosen = useRef<Choice>(null);
  const repeated = useRef(false);
  const [depth, setDepth] = useState<AssistDepth>('tweak');

  useEffect(
    () => () => {
      if (run.current) run.current.cancelled = true;
    },
    [],
  );

  const end = (status: string, extra: Partial<AssistantView> = {}) => {
    run.current = null;
    setView((current) => ({ ...current, ...extra, busy: false, status }));
    announce(
      [status, ...(extra.notes ?? []), talkText(locale, extra.talk ?? null), extra.reply ?? '']
        .join(' ')
        .trim(),
    );
  };

  const failed = (error: ErrorCode, refunded = false) => {
    const notes = refunded ? [t(locale, 'noCredit')] : [];
    end(translateError(locale, error), { error, notes, talk: run.current?.question ?? null });
  };

  const rejected = (result: PostFailure) => {
    if (result.type === 'signedOut') {
      failed('request.forbidden');
      return;
    }
    if (!result.unanswered && result.error !== 'ai.busy') unanswered.current = null;
    const { used, quota } = result.params ?? {};
    if (used !== undefined && quota !== undefined) setUsage({ used, quota });
    failed(result.error, result.params?.refunded === 1);
  };

  const tryCall = (call: ToolCall, site: Site, rev: number) => {
    try {
      return applyToolCall({ site, rev }, call, toolContext(siteId, site));
    } catch {
      return { ok: false, code: 'error.unexpected' } as const;
    }
  };

  const applyCall = (call: ToolCall, expected: Site, rev: number, active: Run) => {
    const result = tryCall(call, expected, rev);
    if (!result.ok) return { error: result.code };
    const { site, args, replaced } = result.patch;
    if (!store.getState().change(() => site, undefined, active.applied > 0)) {
      return { error: 'ai.tool_rejected' as const };
    }
    const sectionId = touchedSection(expected, site, args);
    if (sectionId) {
      store.getState().select(sectionId);
      document.querySelector(`[id="${sectionId}"]`)?.scrollIntoView({ block: 'nearest' });
    }
    const original = active.before?.sections.find((section) => section.id === sectionId)?.style;
    for (const target of replaced ?? []) {
      if (original?.[target] !== undefined) active.replaced.add(target);
    }
    return { site };
  };

  async function applyAll(
    active: Run,
    calls: readonly ToolCall[],
    rev: number,
    sectionId: string | undefined,
  ) {
    let expected = store.getState().site;
    for (const [index, call] of calls.entries()) {
      await pause();
      if (isCancelled(active)) return undefined;
      if (active.applied === 0) {
        expected = store.getState().site;
        active.before = expected;
      } else if (store.getState().site !== expected) return 'stopped';
      const outcome = applyCall(aimedAt(call, expected, sectionId), expected, rev, active);
      const action = t(locale, isKnown(call.name) ? ACTION_KEYS[call.name] : 'actionOther');
      const values = { step: index + 1, total: calls.length, action };
      let line: string;
      if (outcome.site) {
        expected = outcome.site;
        active.applied += 1;
        unanswered.current = null;
        line = t(locale, 'step', values);
      } else {
        const reason = translateError(locale, outcome.error);
        line = t(locale, 'stepSkipped', { ...values, reason });
      }
      const applied = active.applied > 0 ? expected : null;
      setView((current) => ({ ...current, applied, steps: [...current.steps, line] }));
      announce(line);
    }
    await pause();
    return isCancelled(active) ? undefined : 'done';
  }

  const announceBusy = () => {
    const line = view.steps.at(-1) ?? view.status;
    repeated.current = !repeated.current;
    announce(repeated.current ? `${line}${NBSP}` : line);
  };

  const requestIdFor = (asked: Omit<AssistRequest, 'requestId'>) => {
    const key = JSON.stringify(asked);
    const known = unanswered.current;
    const requestId = known?.key === key ? known.requestId : crypto.randomUUID();
    unanswered.current = { key, requestId };
    return requestId;
  };

  const forget = (text: string) => {
    chosen.current = null;
    setDepth('tweak');
    setMessage((typed) => (typed.trim() === text ? '' : typed));
  };

  async function start(own?: DirectRequest) {
    if (run.current) {
      announceBusy();
      return false;
    }
    const text = (own?.message ?? message).trim();
    const style = own?.style;
    if (!text) return false;
    const choice = own ? own.choice : choiceFor(chosen.current, text);
    if (!style) chosen.current = choice ?? null;
    const active: Run = {
      cancelled: false,
      applied: 0,
      before: null,
      replaced: new Set(),
      question: choice?.question ?? null,
    };
    run.current = active;
    const waiting = t(locale, 'waiting');
    setView({ ...IDLE, style: style ?? null, request: text, busy: true, status: waiting });
    announce(waiting);
    const rev = await settle();
    if (isCancelled(active)) return false;
    if (rev === undefined) {
      failed('error.unexpected');
      return false;
    }
    const clarified = choice?.clarified;
    const asked = requestOf({ rev, message: text, style, clarified, depth });
    const result = await send({ requestId: requestIdFor(asked), ...asked });
    if (isCancelled(active)) return false;
    if (result.type !== 'ok') {
      rejected(result);
      return false;
    }
    const { calls, reply, limited, talk, usage: next } = result.body;
    setUsage(next);
    const ending = await applyAll(active, calls, rev, own?.sectionId);
    if (!ending) return false;
    unanswered.current = null;
    if (!style && isAnswered(ending, talk)) forget(text);
    const saved = style !== undefined && active.applied > 0;
    const ended = endedAs(ending, talk, calls);
    const statusKey = endingKey(store.getState().site, own?.sectionId, saved, ended);
    end(t(locale, statusKey, { count: active.applied, max: LIMITS.mareSections }), {
      reply,
      talk,
      notes: [
        ...(limited ? [translateError(locale, 'ai.tool_limit')] : []),
        ...replacedNotes(locale, active.replaced),
      ],
    });
    return saved;
  }

  const pick = (option: string) => {
    const { talk: question, request } = view;
    if (question?.kind !== 'ask_clarification') return;
    const clarified = { question: question.question, option };
    void start({ message: request, choice: { message: request, clarified, question } });
  };

  const cancel = () => {
    const active = run.current;
    if (!active) return;
    active.cancelled = true;
    end(t(locale, 'cancelled', { count: active.applied }));
  };

  const undoAll = () => {
    if (store.getState().site !== view.applied) return;
    store.temporal.getState().undo();
    const status = t(locale, 'undone');
    setView({ ...IDLE, status });
    announce(status);
  };

  return { ...view, message, setMessage, depth, setDepth, usage, start, pick, cancel, undoAll };
}

export type Assistant = ReturnType<typeof useAssistant>;
