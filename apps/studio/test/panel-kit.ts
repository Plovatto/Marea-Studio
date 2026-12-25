import { addMember, createOwnedSite, get, post } from './setup.ts';
import { publishPage } from './visitor-kit.ts';

export async function setupPanel(json: string | null) {
  const owner = await createOwnedSite();
  await get(`/editar/${owner.id}/equipe`, owner.cookie);
  if (json !== null) await publishPage(owner.id, json);
  const team = await addMember(owner.id, owner.cookie, 'equipe', 'eq@example.com');
  const finance = await addMember(owner.id, owner.cookie, 'financeiro', 'fin@example.com');
  return { ...owner, team, finance };
}

export const where = (response: Response) => response.headers.get('location') ?? '';

export const actionAt =
  (path: (siteId: string) => string) =>
  (cookie: string, siteId: string, fields: Record<string, string>) =>
    post(path(siteId), fields, { cookie });
