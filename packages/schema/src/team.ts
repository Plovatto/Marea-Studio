export const INVITE_ROLES = ['equipe', 'financeiro'] as const;
export const MEMBER_ROLES = ['owner', ...INVITE_ROLES] as const;

const INVISIBLE = /[\p{Cf}\p{Default_Ignorable_Code_Point}]/gu;
const DOT_LOOKALIKES = /[\u2024\u3002\uFE52\uFF0E\uFF61]/gu;
const WEB_ADDRESS = /[\p{L}\p{N}\p{M}]\.\p{L}[\p{L}\p{M}]|\d{1,3}(?:\.\d{1,3}){3}|:\/\/|@/u;

export const visibleText = (text: string) => text.normalize('NFKC').replace(INVISIBLE, '');

export const hasWebAddress = (text: string) =>
  WEB_ADDRESS.test(visibleText(text).replace(DOT_LOOKALIKES, '.'));
