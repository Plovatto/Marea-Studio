import { MEMBER_ROLES, type AppId } from '@marea/schema';
import { z } from 'zod';

type PanelRole = (typeof MEMBER_ROLES)[number];

interface PanelModule {
  app: AppId;
  roles: readonly PanelRole[];
}

const PANEL_MODULES = {
  plans: { app: 'plans', roles: MEMBER_ROLES },
  contact: { app: 'contact_form', roles: ['owner', 'equipe'] },
  mailing: { app: 'mailing_list', roles: ['owner', 'equipe'] },
  testimonials: { app: 'testimonial_requests', roles: ['owner', 'equipe'] },
  booking: { app: 'booking', roles: ['owner', 'equipe'] },
  statistics: { app: 'statistics', roles: MEMBER_ROLES },
} as const satisfies Record<string, PanelModule>;

export type PanelModuleId = keyof typeof PANEL_MODULES;

export const PANEL_MODULE_IDS = Object.keys(PANEL_MODULES) as PanelModuleId[];

const enabledApps = z.object({
  apps: z.record(z.string(), z.object({ enabled: z.boolean() })),
});

export function visibleModules(
  published: unknown,
  role: string,
  kept: readonly PanelModuleId[] = [],
): PanelModuleId[] {
  const site = enabledApps.safeParse(published);
  const apps: Readonly<Record<string, { enabled: boolean } | undefined>> = site.success
    ? site.data.apps
    : {};
  return PANEL_MODULE_IDS.filter((id) => {
    const module: PanelModule = PANEL_MODULES[id];
    const open = apps[module.app]?.enabled === true || kept.includes(id);
    return open && module.roles.some((allowed) => allowed === role);
  });
}
