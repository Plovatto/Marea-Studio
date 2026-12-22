import {
  QUOTA_MINIMUM,
  quotaDay,
  translateLanguages,
  type CreditMeter,
  type LanguageJob,
  type LanguageResult,
  type LedgerAction,
  type TranslateError,
  type TranslateOptions,
} from '@marea/ai';
import { consumeCredits, DbError, readCreditUsage, type Context } from '@marea/db';
import { sha256Hex } from '@marea/worker-kit';
import { refreshDailyQuota } from './credits.server.ts';
import { resolveGeminiKey } from './key.server.ts';
import { modelAccess } from './run.server.ts';

const REQUEST_ID_LENGTH = 24;

const ACTION: LedgerAction = 'translate';

const unlimited: CreditMeter = { afford: () => true, charge: () => Promise.resolve(true) };

async function creditMeter(context: Context): Promise<CreditMeter> {
  const now = context.now();
  await refreshDailyQuota(now);
  const day = quotaDay(now);
  const usage = await readCreditUsage(context, { day, fallbackQuota: QUOTA_MINIMUM });
  let remaining = usage.quota - usage.used;
  return {
    afford: (credits) => credits <= remaining,
    async charge(requestId, credits) {
      try {
        const spent = await consumeCredits(context, {
          day,
          requestId,
          action: ACTION,
          credits,
          fallbackQuota: QUOTA_MINIMUM,
        });
        remaining = spent.quota - spent.used;
        return true;
      } catch (error) {
        if (error instanceof DbError && error.code === 'CONFLICT') return true;
        if (!(error instanceof DbError && error.code === 'AI_QUOTA_REACHED')) throw error;
        remaining = 0;
        return false;
      }
    },
  };
}

const failed = (jobs: readonly LanguageJob[], error: TranslateError): LanguageResult[] =>
  jobs.map((job) => ({ language: job.language, accepted: {}, error }));

const onOwnKey = (result: LanguageResult): LanguageResult =>
  result.error === 'ai.exhausted' ? { ...result, error: 'ai.own_key_exhausted' } : result;

export const translationRequestId = async (siteId: string, rev: number) =>
  (await sha256Hex(`translate:${siteId}:${String(rev)}`)).slice(0, REQUEST_ID_LENGTH);

export async function runTranslation(
  context: Context,
  jobs: readonly LanguageJob[],
  options: Pick<TranslateOptions, 'main' | 'terms' | 'requestId'>,
): Promise<LanguageResult[]> {
  try {
    const key = await resolveGeminiKey(context.userId);
    if (!key) return failed(jobs, 'ai.unavailable');
    const own = key.source === 'own';
    const credits = own ? unlimited : await creditMeter(context);
    const results = await translateLanguages(jobs, {
      ...options,
      ...modelAccess({ apiKey: key.apiKey, own }),
      credits,
    });
    return own ? results.map(onOwnKey) : results;
  } catch {
    console.error('translation failed');
    return failed(jobs, 'error.unexpected');
  }
}
