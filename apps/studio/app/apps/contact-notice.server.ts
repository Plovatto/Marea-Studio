import {
  claimNotice,
  confirmNotice,
  failNotice,
  findNoticeCandidates,
  sweepNotices,
} from '@marea/db';
import { contactNoticeEmail } from '@marea/email';
import { localeFromHeader } from '@marea/i18n';
import { adminPath, LANGUAGES } from '@marea/schema';
import { logFailure } from '@marea/worker-kit';
import { appEnv, emailSender } from '../auth/services.server.ts';

const NOTICES_PER_RUN = 5;

const knownLocale = (value: string | null) =>
  LANGUAGES.find((language) => language === value) ?? localeFromHeader(null);

export async function sendContactNotices(now: number): Promise<number> {
  const { DB, BETTER_AUTH_URL } = appEnv();
  await sweepNotices(DB, now);
  const candidates = await findNoticeCandidates(DB, { now, limit: NOTICES_PER_RUN });
  const send = emailSender();
  let sent = 0;
  for (const candidate of candidates) {
    const slot = { siteId: candidate.siteId, now };
    if (!(await claimNotice(DB, slot))) break;
    try {
      await send({
        to: candidate.email,
        ...contactNoticeEmail(knownLocale(candidate.locale), {
          site: candidate.siteName,
          count: candidate.pending,
          url: new URL(`${adminPath(candidate.siteId)}/mensagens`, BETTER_AUTH_URL).href,
        }),
      });
    } catch (error) {
      logFailure('contact notice was not sent', error, candidate.siteId);
      await failNotice(DB, slot);
      continue;
    }
    sent += 1;
    try {
      await confirmNotice(DB, slot);
    } catch (error) {
      logFailure('contact notice was not confirmed', error, candidate.siteId);
    }
  }
  return sent;
}
