import { applyToolCall, type ToolCall, type ToolContext } from '@marea/ai/browser';
import {
  createTranslator,
  translateError,
  assistant,
  type ErrorCode,
  type Locale,
} from '@marea/i18n';
import type { Site } from '@marea/schema';
import { useEffect, useRef, useState } from 'react';
import { createSection, newSectionId } from '../../lib/sections.ts';
import type { AiUsage } from './ai-meter.tsx';
import type { Assist } from './assist.ts';
import type { EditorStore } from './store.ts';

const t = createTranslator(assistant);

const STEP_MS = 700;

const ACTION_KEYS = {
  set_theme: 'actionTheme',
  set_meta: 'actionMeta',
  update_text: 'actionText',
  add_section: 'actionAddSection',
  move_section: 'actionMoveSection',
  set_section_hidden: 'actionHideSection',
  add_item: 'actionAddItem',
  update_item: 'actionUpdateItem',
  remove_item: 'actionRemoveItem',
  set_background: 'actionBackground',
  set_animation: 'actionAnimation',
} as const;

const isKnown = (name: string): name is keyof typeof ACTION_KEYS =>
  Object.hasOwn(ACTION_KEYS, name);

export interface AssistantView {
  busy: boolean;
  status: string;
  reply: string | null;
  notes: readonly string[];
  steps: readonly string[];
  applied: Site | null;
}

const IDLE: AssistantView = {
  busy: false,
  status: '',
  reply: null,
  notes: [],
  steps: [],
  applied: null,
};

interface Run {
  cancelled: boolean;
  applied: number;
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

const pause = () => new Promise((resolve) => setTimeout(resolve, STEP_MS));

const isCancelled = (run: Run) => run.cancelled;

const toolContext = (siteId: string, site: Site): ToolContext => ({
  siteId,
  newId: newSectionId,
  sectionDefaults: (type) => createSection(type, newSectionId(), site.i18n.main),
});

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
  const unanswered = useRef<{ message: string; rev: number; requestId: string }>(null);

  useEffect(
    () => () => {
      if (run.current) run.current.cancelled = true;
    },
    [],
  );

  const end = (status: string, extra: Partial<AssistantView> = {}) => {
    run.current = null;
    setView((current) => ({ ...current, ...extra, busy: false, status }));
    announce([status, ...(extra.notes ?? []), extra.reply ?? ''].join(' ').trim());
  };

  const failed = (error: ErrorCode, refunded = false) => {
    end(translateError(locale, error), { notes: refunded ? [t(locale, 'noCredit')] : [] });
  };

  const tryCall = (call: ToolCall, site: Site, rev: number) => {
    try {
      return applyToolCall({ site, rev }, call, toolContext(siteId, site));
    } catch {
      return { ok: false, code: 'error.unexpected' } as const;
    }
  };

  const applyCall = (call: ToolCall, expected: Site, rev: number, joined: boolean) => {
    const result = tryCall(call, expected, rev);
    if (!result.ok) return { error: result.code };
    const { site, args } = result.patch;
    if (!store.getState().change(() => site, undefined, joined)) {
      return { error: 'ai.tool_rejected' as const };
    }
    const sectionId = touchedSection(expected, site, args);
    if (sectionId) {
      store.getState().select(sectionId);
      document.querySelector(`[id="${sectionId}"]`)?.scrollIntoView({ block: 'nearest' });
    }
    return { site };
  };

  async function applyAll(active: Run, calls: readonly ToolCall[], sent: Site, rev: number) {
    let expected = sent;
    for (const [index, call] of calls.entries()) {
      await pause();
      if (isCancelled(active)) return undefined;
      if (store.getState().site !== expected) return 'stopped';
      const outcome = applyCall(call, expected, rev, active.applied > 0);
      const action = t(locale, isKnown(call.name) ? ACTION_KEYS[call.name] : 'actionOther');
      const values = { step: index + 1, total: calls.length, action };
      let line: string;
      if (outcome.site) {
        expected = outcome.site;
        active.applied += 1;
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

  async function start() {
    const text = message.trim();
    if (run.current || !text) return;
    const active: Run = { cancelled: false, applied: 0 };
    run.current = active;
    const waiting = t(locale, 'waiting');
    setView({ ...IDLE, busy: true, status: waiting });
    announce(waiting);
    const rev = await settle();
    if (isCancelled(active)) return;
    if (rev === undefined) {
      failed('error.unexpected');
      return;
    }
    const sent = store.getState().site;
    const known = unanswered.current;
    const requestId =
      known?.message === text && known.rev === rev ? known.requestId : crypto.randomUUID();
    unanswered.current = { message: text, rev, requestId };
    const result = await send({ requestId, rev, message: text });
    if (isCancelled(active)) return;
    if (result.type === 'signedOut') {
      failed('request.forbidden');
      return;
    }
    if (result.type === 'refused') {
      if (!result.unanswered && result.error !== 'ai.busy') unanswered.current = null;
      failed(result.error, result.params?.refunded === 1);
      return;
    }
    unanswered.current = null;
    const { calls, reply, limited, usage: next } = result.body;
    setUsage(next);
    const ending =
      store.getState().site === sent ? await applyAll(active, calls, sent, rev) : 'stopped';
    if (!ending) return;
    if (ending === 'done') setMessage('');
    end(t(locale, ending, { count: active.applied }), {
      reply,
      notes: limited ? [translateError(locale, 'ai.tool_limit')] : [],
    });
  }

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

  return { ...view, message, setMessage, usage, start, cancel, undoAll };
}

export type Assistant = ReturnType<typeof useAssistant>;
