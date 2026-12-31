import { charges } from '../schema/index.ts';

export const chargeColumns = {
  paymentId: charges.asaasPaymentId,
  status: charges.status,
  amountMinor: charges.amountMinor,
  dueDate: charges.dueDate,
};
