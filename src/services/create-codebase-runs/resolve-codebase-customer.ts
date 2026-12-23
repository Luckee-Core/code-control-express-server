import { recordCreateCodebaseCustomerAiExchange } from '../../data/create-codebase-customer-ai-exchanges';
import type { CreateCodebaseRun } from '../../model/create-codebase-run';
import type { CanonicalDataClient } from '../canonical-data-client';
import { CUSTOMER_PROMPT_TYPE } from './config';
import { createCodebaseDraftCustomer } from './create-codebase-draft-customer';
import {
  buildCodebaseCustomerPrompt,
  CODEBASE_CUSTOMER_SCHEMA,
  decideCodebaseCustomer,
  parseCodebaseCustomerResponse,
} from './customer-stage';
import { loadCodebaseCustomerOptions } from './load-codebase-customer-options';
import { runCodebasePrompt } from './run-codebase-prompt';
import type { CodebaseCustomerOption, CreateCodebaseAiClient } from './types';

export type ResolvedCodebaseCustomer =
  | { kind: 'resolved'; customer: CodebaseCustomerOption; created: boolean; note: string }
  | { kind: 'none'; note: string }
  | { kind: 'failed'; error: string };

/**
 * Customer stage. The AI only suggests (customer prompt, its own trio); this code acts: 'existing' → that
 * customer; 'new' → a customer with the same name slug is reused, else a draft customer is created in My Ops
 * Tracker; 'none' → no customer (the run stops with needs_customer). A CRM read/write or AI failure → failed
 * (a retry resumes the run).
 */
export const resolveCodebaseCustomer = async (
  client: CanonicalDataClient,
  ai: CreateCodebaseAiClient,
  run: CreateCodebaseRun,
): Promise<ResolvedCodebaseCustomer> => {
  let customers: CodebaseCustomerOption[];
  try {
    customers = await loadCodebaseCustomerOptions();
  } catch (error) {
    return { kind: 'failed', error: `Could not read customers from My Ops Tracker: ${error instanceof Error ? error.message : String(error)}` };
  }

  const { systemPrompt, userMessage } = buildCodebaseCustomerPrompt({ text: run.input_text, customers });
  const outcome = await runCodebasePrompt({
    ai,
    promptType: CUSTOMER_PROMPT_TYPE,
    systemPrompt,
    userMessage,
    schema: CODEBASE_CUSTOMER_SCHEMA,
    parse: (json) => parseCodebaseCustomerResponse(json, { customerIds: customers.map((customer) => customer.id) }),
    record: (call) => recordCreateCodebaseCustomerAiExchange(client, { ...call, create_codebase_run_id: run.id }),
    label: 'customer',
  });
  if (!outcome.ok) return { kind: 'failed', error: `Customer AI call failed: ${outcome.error}` };

  const decision = decideCodebaseCustomer(outcome.value, customers);
  switch (decision.kind) {
    case 'existing':
      return {
        kind: 'resolved',
        customer: decision.customer,
        created: false,
        note: decision.matchedByName
          ? `"${decision.customer.name}" already exists; using it instead of creating it`
          : `Existing customer "${decision.customer.name}"`,
      };
    case 'create':
      try {
        const customer = await createCodebaseDraftCustomer(decision.name);
        return { kind: 'resolved', customer, created: true, note: `Created draft customer "${customer.name}" in My Ops Tracker (needs review)` };
      } catch (error) {
        return { kind: 'failed', error: `Could not create customer "${decision.name}" in My Ops Tracker: ${error instanceof Error ? error.message : String(error)}` };
      }
    case 'none':
      return { kind: 'none', note: outcome.value.reason || 'The text names no known customer and does not ask to create one' };
  }
};
