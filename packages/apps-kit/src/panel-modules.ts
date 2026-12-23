import { MEMBER_ROLES, type AppId } from '@marea/schema';
import { z } from 'zod';

type PanelRole = (typeof MEMBER_ROLES)[number];

interface PanelModule {
  app: AppId;
  roles: readonly PanelRole[];
}

const PANEL_MODULES = {
  plans: { app: 'plans', roles: MEMBER_ROLES },
} as const satisfies Record<string, PanelModule>;

export type PanelModuleId = keyof typeof PANEL_MODULES;

const PANEL_MODULE_IDS = Object.keys(PANEL_MODULES) as PanelModuleId[];

const enabledApps = z.object({
  apps: z.record(z.string(), z.object({ enabled: z.boolean() })),
});

export function visibleModules(published: unknown, role: string): PanelModuleId[] {
  const site = enabledApps.safeParse(published);
  if (!site.success) return [];
  const { apps } = site.data;
  return PANEL_MODULE_IDS.filter((id) => {
    const module: PanelModule = PANEL_MODULES[id];
    return apps[module.app]?.enabled === true && module.roles.some((allowed) => allowed === role);
  });
}
