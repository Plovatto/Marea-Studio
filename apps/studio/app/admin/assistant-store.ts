import {
  ASSISTANT_REQUEST_PREFIX,
  assistantAnswerSchema,
  type ActionIntent,
  type AssistantAnswer,
} from '@marea/apps-kit';
import type { ErrorCode } from '@marea/i18n';
import { adminPath } from '@marea/schema';
import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import { postJson, type PostFailure } from '../lib/post-json.ts';

export type Entry =
  | { id: number; who: 'me'; text: string }
  | { id: number; who: 'ai'; answer: AssistantAnswer }
  | { id: number; who: 'ai'; error: ErrorCode; refunded: boolean };

export interface AssistantState {
  open: boolean;
  accepted: boolean | null;
  noticeError: ErrorCode | null;
  busy: boolean;
  draft: string;
  entries: readonly Entry[];
}

const INITIAL: AssistantState = {
  open: false,
  accepted: null,
  noticeError: null,
  busy: false,
  draft: '',
  entries: [],
};

const stateSchema = z.strictObject({ accepted: z.boolean() });

const states = new Map<string, AssistantState>();
const listeners = new Set<() => void>();

let nextEntry = 0;

let unanswered: { siteId: string; text: string; requestId: string } | null = null;

const read = (siteId: string) => states.get(siteId) ?? INITIAL;

function change(siteId: string, patch: Partial<AssistantState>) {
  states.set(siteId, { ...read(siteId), ...patch });
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useAssistantState = (siteId: string) =>
  useSyncExternalStore(
    subscribe,
    () => read(siteId),
    () => INITIAL,
  );

const endpoint = (siteId: string) => `${adminPath(siteId)}/assistente`;

let focusRequested = false;

export const takeFocusRequest = () => {
  const requested = focusRequested;
  focusRequested = false;
  return requested;
};

let mainFocusPath: string | null = null;

export const closeForNavigation = (siteId: string, path: string) => {
  mainFocusPath = path;
  focusRequested = false;
  change(siteId, { open: false });
};

export const wantsMainFocus = () => mainFocusPath !== null;

export const takeMainFocus = (path: string) => {
  const wanted = mainFocusPath === path;
  if (wanted) mainFocusPath = null;
  return wanted;
};

export const setOpen = (siteId: string, open: boolean) => {
  focusRequested = open;
  mainFocusPath = null;
  change(siteId, { open });
};

export const setDraft = (siteId: string, draft: string) => {
  change(siteId, { draft });
};

export async function loadNotice(siteId: string) {
  if (read(siteId).accepted !== null) return;
  try {
    const response = await fetch(endpoint(siteId), { redirect: 'manual' });
    const body = stateSchema.safeParse(response.ok ? await response.json() : null);
    change(siteId, { accepted: body.success && body.data.accepted });
  } catch {
    change(siteId, { accepted: false });
  }
}

export async function acceptNotice(siteId: string) {
  const result = await postJson(endpoint(siteId), { kind: 'accept' }, z.unknown());
  if (result.type === 'ok') {
    focusRequested = true;
    change(siteId, { accepted: true, noticeError: null });
  } else {
    change(siteId, {
      noticeError: result.type === 'signedOut' ? 'request.forbidden' : result.error,
    });
  }
}

type Unnumbered<Item> = Item extends unknown ? Omit<Item, 'id'> : never;

const append = (siteId: string, entry: Unnumbered<Entry>) => {
  nextEntry += 1;
  change(siteId, { entries: [...read(siteId).entries, { ...entry, id: nextEntry }] });
};

const requestIdFor = (siteId: string, text: string) => {
  const requestId =
    unanswered?.siteId === siteId && unanswered.text === text
      ? unanswered.requestId
      : `${ASSISTANT_REQUEST_PREFIX}${crypto.randomUUID()}`;
  unanswered = { siteId, text, requestId };
  return requestId;
};

type Failure = PostFailure;

const failureError = (result: Failure) =>
  result.type === 'signedOut' ? 'request.forbidden' : result.error;

function appendFailure(siteId: string, result: Failure) {
  const error = failureError(result);
  if (error === 'assistant.notice_required') change(siteId, { accepted: false });
  const refunded = result.type === 'refused' && result.params?.refunded === 1;
  append(siteId, { who: 'ai', error, refunded });
}

function answerFailed(siteId: string, text: string, typed: boolean, result: Failure) {
  const error = failureError(result);
  const kept = result.type === 'refused' && (result.unanswered === true || error === 'ai.busy');
  if (!kept) unanswered = null;
  if (typed) change(siteId, { draft: text });
  appendFailure(siteId, result);
}

function received(siteId: string, body: unknown) {
  const answer = assistantAnswerSchema.safeParse(body);
  if (answer.success) append(siteId, { who: 'ai', answer: answer.data });
  else append(siteId, { who: 'ai', error: 'error.unexpected', refunded: false });
}

export async function ask(siteId: string, text: string, typed = false) {
  if (read(siteId).busy) return;
  append(siteId, { who: 'me', text });
  change(siteId, typed ? { busy: true, draft: '' } : { busy: true });
  const result = await postJson(
    endpoint(siteId),
    {
      kind: 'ask',
      requestId: requestIdFor(siteId, text),
      message: text,
    },
    z.unknown(),
  );
  if (result.type === 'ok') {
    unanswered = null;
    received(siteId, result.body);
  } else {
    answerFailed(siteId, text, typed, result);
  }
  change(siteId, { busy: false });
}

export async function prepare(siteId: string, intent: ActionIntent, subscriberId: string) {
  if (read(siteId).busy) return;
  change(siteId, { busy: true });
  const result = await postJson(
    endpoint(siteId),
    {
      kind: 'prepare',
      intent,
      subscriberId,
    },
    z.unknown(),
  );
  if (result.type === 'ok') received(siteId, result.body);
  else appendFailure(siteId, result);
  change(siteId, { busy: false });
}
