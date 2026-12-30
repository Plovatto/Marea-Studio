import { createTranslator, emails, type Locale } from '@marea/i18n';

const t = createTranslator(emails);

const ROLE_KEYS = { equipe: 'roleEquipe', financeiro: 'roleFinanceiro' } as const;

export function invitationEmail(
  locale: Locale,
  input: { inviter: string | null; site: string; role: keyof typeof ROLE_KEYS; url: string },
) {
  const params = {
    inviter: input.inviter ?? t(locale, 'invitationUnknownInviter'),
    site: input.site,
    role: t(locale, ROLE_KEYS[input.role]),
    url: input.url,
  };
  return {
    subject: t(locale, 'invitationSubject', params),
    text: t(locale, 'invitationText', params),
  };
}
