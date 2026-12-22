import { createAccessControl } from 'better-auth/plugins/access';
import { defaultStatements, ownerAc } from 'better-auth/plugins/organization/access';

const access = createAccessControl(defaultStatements);

export const teamAccess = access;

export const teamRoles = {
  owner: access.newRole(ownerAc.statements),
  equipe: access.newRole({}),
  financeiro: access.newRole({}),
};

export const INVITATION_SECONDS = 7 * 24 * 60 * 60;
