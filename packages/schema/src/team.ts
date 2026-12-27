export const INVITE_ROLES = ['equipe', 'financeiro'] as const;
export const MEMBER_ROLES = ['owner', ...INVITE_ROLES] as const;

const WEB_ADDRESS = /[\p{L}\p{N}]\.\p{L}{2}|:\/\/|@/u;

export const hasWebAddress = (text: string) => WEB_ADDRESS.test(text);
