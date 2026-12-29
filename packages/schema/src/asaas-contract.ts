import { z } from 'zod';
import type { SubscriptionCycle } from './apps-rules.ts';

export const ASAAS_ENVIRONMENTS = ['sandbox', 'production'] as const;

export type AsaasEnvironment = (typeof ASAAS_ENVIRONMENTS)[number];

export const ASAAS_CYCLES = { month: 'MONTHLY', year: 'YEARLY' } as const satisfies Record<
  SubscriptionCycle,
  string
>;

export const asaasCustomerIdSchema = z.string().regex(/^cus_[A-Za-z0-9]{1,64}$/);

export const asaasSubscriptionIdSchema = z.string().regex(/^sub_[A-Za-z0-9]{1,64}$/);

export const asaasPaymentIdSchema = z.string().regex(/^\w{1,100}$/);
