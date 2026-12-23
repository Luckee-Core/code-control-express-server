import type { CodebaseCustomerOption } from '../types';
import { isSameCodebaseName } from '../to-codebase-name-slug';
import type { CodebaseCustomerSuggestion } from './parse-response';

export type CodebaseCustomerDecision =
  | { kind: 'existing'; customer: CodebaseCustomerOption; matchedByName: boolean }
  | { kind: 'create'; name: string }
  | { kind: 'none' };

/**
 * What the customer stage does with a cleaned suggestion. 'existing' → that customer; 'new' → a customer with the
 * same name (ignoring case, punctuation and spacing) is reused instead of creating a second one, else create; 'none' → no customer. Pure.
 */
export const decideCodebaseCustomer = (
  suggestion: CodebaseCustomerSuggestion,
  customers: CodebaseCustomerOption[],
): CodebaseCustomerDecision => {
  if (suggestion.decision === 'existing') {
    const customer = customers.find((candidate) => candidate.id === suggestion.customerId);
    return customer ? { kind: 'existing', customer, matchedByName: false } : { kind: 'none' };
  }
  if (suggestion.decision === 'new') {
    const same = customers.find((candidate) => isSameCodebaseName(candidate.name, suggestion.newCustomerName));
    return same ? { kind: 'existing', customer: same, matchedByName: true } : { kind: 'create', name: suggestion.newCustomerName };
  }
  return { kind: 'none' };
};
