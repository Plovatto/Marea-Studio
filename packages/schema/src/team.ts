export const INVITE_ROLES = ['equipe', 'financeiro'] as const;
export const MEMBER_ROLES = ['owner', ...INVITE_ROLES] as const;
