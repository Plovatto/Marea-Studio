import { addMember, createOwnedSite, get } from './setup.ts';
import { publishPage } from './visitor-kit.ts';

export async function setupPanel(json: string | null) {
  const owner = await createOwnedSite();
  await get(`/editar/${owner.id}/equipe`, owner.cookie);
  if (json !== null) await publishPage(owner.id, json);
  const team = await addMember(owner.id, owner.cookie, 'equipe', 'eq@example.com');
  const finance = await addMember(owner.id, owner.cookie, 'financeiro', 'fin@example.com');
  return { ...owner, team, finance };
}
