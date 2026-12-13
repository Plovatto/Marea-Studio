import { saveChosenLocale } from '@marea/db';
import { failure } from '@marea/worker-kit';
import { redirect, type ActionFunctionArgs } from 'react-router';
import { z } from 'zod';
import { guarded, readSession } from '../auth/guard.server.ts';
import { appEnv } from '../auth/services.server.ts';
import { dropChoice, keepChoice, localeSchema } from '../i18n/locale.server.ts';

const form = z.strictObject({ locale: localeSchema });

export const action = guarded('public', async (args: ActionFunctionArgs) => {
  const parsed = form.safeParse(Object.fromEntries(await args.request.formData()));
  if (!parsed.success) return failure(400, { error: 'request.invalid' });

  const { locale } = parsed.data;
  const session = await readSession(args);
  if (session) await saveChosenLocale(appEnv().DB, session.user.id, locale);
  return redirect('/', { headers: { 'set-cookie': session ? dropChoice : keepChoice(locale) } });
});
