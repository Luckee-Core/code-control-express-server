import { invokeOpsOrThrow } from '../ops-tracker-client';
import type { CodebaseCustomerOption } from './types';

/**
 * Creates a customer in the My Ops Tracker CRM as a draft for review (`review_status: 'draft'`,
 * `status: 'pending_review'`, no owner; ops Express ADRs 054/055) through storage invoke `createCustomer` on
 * the main gateway, the same path Code Control already uses to delete customers. Throws on failure.
 */
export const createCodebaseDraftCustomer = async (name: string): Promise<CodebaseCustomerOption> => {
  const customer = await invokeOpsOrThrow<{ id: string; name: string }>('createCustomer', [
    { user_id: null, name, status: 'pending_review', review_status: 'draft' },
  ]);
  if (!customer || typeof customer.id !== 'string') {
    throw new Error('My Ops Tracker createCustomer returned no customer');
  }
  console.log('💾 [create-codebase] Draft customer created in My Ops Tracker', { customerId: customer.id });
  return { id: customer.id, name: customer.name ?? name };
};
