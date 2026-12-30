import { saveChosenLocale } from '@marea/db';
import { LIMITS } from '@marea/schema';
import { failure } from '@marea/worker-kit';
import { redirectDocument, type ActionFunctionArgs } from 'react-router';
import { z } from 'zod';
import { guarded, readSession } from '../auth/guard.server.ts';
import { appEnv } from '../auth/services.server.ts';
import { dropChoice, keepChoice, localeSchema } from '../i18n/locale.server.ts';
import { readFormUpTo, refuseLargeForm } from '../lib/read-form.ts';

const form = z.strictObject({ locale: localeSchema });

export const action = guarded('public', async (args: ActionFunctionArgs) => {
  const fields = await readFormUpTo(args.request, LIMITS.languageFormBytes);
  if (!fields) return refuseLargeForm();
  const parsed = form.safeParse(fields);
  if (!parsed.success) return failure(400, { error: 'request.invalid' });

  const { locale } = parsed.data;
  const session = await readSession(args);
  if (session) await saveChosenLocale(appEnv().DB, session.user.id, locale);
  return redirectDocument('/', {
    headers: { 'set-cookie': session ? dropChoice : keepChoice(locale) },
  });
});
