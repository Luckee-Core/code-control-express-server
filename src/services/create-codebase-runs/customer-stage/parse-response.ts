import { MAX_NAME_CHARS, MAX_REASON_CHARS } from '../config';
import { readSuggestionText } from '../read-suggestion-text';

/** Cleaned customer suggestion. `customerId` is always one of the ids shown, or ''. */
export type CodebaseCustomerSuggestion = {
  decision: 'existing' | 'new' | 'none';
  customerId: string;
  newCustomerName: string;
  reason: string;
};

const none = (reason: string): CodebaseCustomerSuggestion => ({ decision: 'none', customerId: '', newCustomerName: '', reason });

/**
 * Cleans the customer prompt's JSON; never trusts the model. 'existing' needs a customerId that is one of the
 * ids shown, else it reads as 'none'; 'new' needs a non-empty name, else 'none'; anything malformed is 'none'.
 * Fields that do not belong to the decision are cleared. Pure.
 */
export const parseCodebaseCustomerResponse = (
  json: unknown,
  input: { customerIds: string[] },
): CodebaseCustomerSuggestion => {
  const raw = json && typeof json === 'object' ? (json as Record<string, unknown>) : {};
  const decision = typeof raw.decision === 'string' ? raw.decision.trim().toLowerCase() : '';
  const reason = readSuggestionText(raw.reason, MAX_REASON_CHARS);
  if (decision === 'existing') {
    const customerId = typeof raw.customerId === 'string' ? raw.customerId.trim() : '';
    if (customerId && input.customerIds.includes(customerId)) {
      return { decision: 'existing', customerId, newCustomerName: '', reason };
    }
    return none(reason ? `Unknown customer id ignored: ${reason}` : 'Unknown customer id ignored');
  }
  if (decision === 'new') {
    const newCustomerName = readSuggestionText(raw.newCustomerName, MAX_NAME_CHARS);
    return newCustomerName ? { decision: 'new', customerId: '', newCustomerName, reason } : none(reason);
  }
  return none(reason);
};
