import { invokeOpsOrThrow } from '../ops-tracker-client';
import type { CodebaseCustomerOption } from './types';

type OpsCustomerRow = { id: string; name: string; status?: string | null };

/**
 * Customers the customer stage may pick, from the My Ops Tracker CRM (ADR 010, storage invoke `listCustomers`
 * through the main gateway): every customer that is not `inactive`, drafts included (so a customer an earlier
 * request created is found again). Throws when the CRM cannot be read.
 */
export const loadCodebaseCustomerOptions = async (): Promise<CodebaseCustomerOption[]> => {
  const rows = await invokeOpsOrThrow<OpsCustomerRow[]>('listCustomers', []);
  return (Array.isArray(rows) ? rows : [])
    .filter((row) => row && typeof row.id === 'string' && typeof row.name === 'string' && row.status !== 'inactive')
    .map((row) => ({ id: row.id, name: row.name }));
};
