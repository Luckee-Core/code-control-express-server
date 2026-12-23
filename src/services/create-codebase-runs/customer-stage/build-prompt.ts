import type { CodebaseCustomerOption } from '../types';

/**
 * Prompt for the customer stage of "Create codebase": which customer (client company) is the new codebase
 * for? The model only suggests; code checks the id and does any creating. The user message is JSON with the
 * text and every customer (id + name). Pure.
 */
export const buildCodebaseCustomerPrompt = (input: {
  text: string;
  customers: CodebaseCustomerOption[];
}): { systemPrompt: string; userMessage: string } => {
  const systemPrompt = [
    'You read one short request from a software consultant asking to start a new codebase (a software project to be built).',
    'Decide only which CUSTOMER (client company) the codebase is for. You do not create anything; you only suggest.',
    '',
    'Return JSON with:',
    '- decision:',
    '  - "existing" when the text names or clearly refers to a customer in the "customers" list (match loosely: "womenheart" → "WomenHeart", "for women heart" → "WomenHeart").',
    '  - "new" ONLY when the text explicitly asks to create, add or set up a new customer or client ("for a new client called Acme", "create a customer for Pat\'s Bakery"). A customer name that matches nothing in the list is NOT a request to create one: return "none" for it.',
    '  - "none" when the text names no customer, or names one that is not in the list without asking to create it.',
    '- customerId: when decision is "existing", the "id" of that customer copied exactly from the list. Otherwise "".',
    '- newCustomerName: when decision is "new", the new customer\'s name as the person wrote it, without words like "new", "customer", "client" or "called". Otherwise "".',
    '- reason: one short sentence saying why.',
    '',
    'The codebase or app name is not a customer name ("expo inventory for WomenHeart": the customer is WomenHeart). Never invent an id or a name.',
  ].join('\n');
  const userMessage = JSON.stringify({ text: input.text, customers: input.customers }, null, 2);
  return { systemPrompt, userMessage };
};
