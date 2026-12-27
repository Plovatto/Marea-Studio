import { consumeDailyLimit, consumeLimit, dailyCap } from '@marea/db';
import { sha256Hex } from '@marea/worker-kit';
import { appEnv } from '../auth/services.server.ts';

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

const AI_RUNS_PER_MINUTE = 10;
const AI_RUNS_PER_HOUR = 60;
const KEY_CHECKS_PER_HOUR = 10;

const within = (key: string, max: number, windowMs: number) =>
  consumeLimit(appEnv().DB, { key, max, windowMs, now: Date.now() });

export const allowAiRun = async (userId: string) =>
  (await within(`ai:minute:${userId}`, AI_RUNS_PER_MINUTE, MINUTE_MS)) &&
  (await within(`ai:hour:${userId}`, AI_RUNS_PER_HOUR, HOUR_MS));

export const allowKeyCheck = (userId: string) =>
  within(`ai:key:${userId}`, KEY_CHECKS_PER_HOUR, HOUR_MS);

const ASAAS_CHECKS_PER_HOUR = 10;

export const allowAsaasCheck = (userId: string) =>
  within(`asaas:key:${userId}`, ASAAS_CHECKS_PER_HOUR, HOUR_MS);

const INVITATIONS_PER_HOUR = 20;

export const allowInvitation = (siteId: string) =>
  within(`team:invite:${siteId}`, INVITATIONS_PER_HOUR, HOUR_MS);

const INVITATIONS_PER_OWNER_PER_DAY = 10;
const INVITATIONS_PER_OWNER_AND_RECIPIENT_PER_DAY = 2;
const INVITATIONS_PER_RECIPIENT_PER_DAY = 5;

export const allowInvitationFrom = (ownerId: string) =>
  consumeDailyLimit(appEnv().DB, {
    key: `team:invite:owner:${ownerId}`,
    max: INVITATIONS_PER_OWNER_PER_DAY,
    now: Date.now(),
  });

export const allowInvitationTo = async (ownerId: string, address: string) => {
  const hash = await sha256Hex(address);
  return (
    (await consumeDailyLimit(appEnv().DB, {
      key: `team:invite:pair:${ownerId}:${hash}`,
      max: INVITATIONS_PER_OWNER_AND_RECIPIENT_PER_DAY,
      now: Date.now(),
    })) &&
    (await consumeDailyLimit(appEnv().DB, {
      key: `team:invite:to:${hash}`,
      max: INVITATIONS_PER_RECIPIENT_PER_DAY,
      now: Date.now(),
    }))
  );
};

const MEMBER_QUESTIONS_PER_DAY = 20;

const memberQuestions = (siteId: string) => ({
  key: `panel-ai:${siteId}`,
  max: MEMBER_QUESTIONS_PER_DAY,
  now: Date.now(),
});

export const memberQuestionsReached = (siteId: string) =>
  dailyCap(appEnv().DB, memberQuestions(siteId)).reached();

export const takeMemberQuestion = (siteId: string) =>
  consumeDailyLimit(appEnv().DB, memberQuestions(siteId));

export const allowPanelQuestion = async (userId: string) =>
  (await within(`panel-ai:minute:${userId}`, AI_RUNS_PER_MINUTE, MINUTE_MS)) &&
  (await within(`panel-ai:hour:${userId}`, AI_RUNS_PER_HOUR, HOUR_MS));
