import type { CodebaseProjectOption } from '../types';

/**
 * Prompt for the project stage of "Create codebase": does the text refer to one of the customer's existing
 * software systems, and if not, what should the new one be called and how is it described? The model only
 * suggests; code checks the id, compares names and creates. The user message is JSON with the text, the
 * customer's name and its software systems. Pure.
 */
export const buildCodebaseProjectPrompt = (input: {
  text: string;
  customerName: string;
  projects: CodebaseProjectOption[];
}): { systemPrompt: string; userMessage: string } => {
  const systemPrompt = [
    'You read one short request from a software consultant asking to start a new codebase (a software project to be built) for a customer.',
    'Decide only whether the request is about one of the customer\'s EXISTING software systems, or a NEW one, and name and describe a new one. You do not create anything; you only suggest.',
    '',
    'Return JSON with:',
    '- decision:',
    '  - "existing" when the codebase the text asks for is clearly one in the "projects" list (same app, matched loosely: "expo inventory" → "Expo Inventory").',
    '  - "new" otherwise.',
    '- softwareSystemId: when decision is "existing", the "id" of that project copied exactly from the list. Otherwise "".',
    '- name: when decision is "new", a short name for the software system in Title Case, as the person called it ("called expo inventory" → "Expo Inventory"). Without the customer\'s name unless the person made it part of the name, and without words like "app", "codebase" or "project" unless they are part of the name. If the person gave no name, a short name from what it does. Otherwise "".',
    '- description: when decision is "new", one to three plain sentences on what the software does and for whom, using only what the text says (features, data, users). Otherwise "".',
    '- reason: one short sentence saying why.',
    '',
    'Never invent an id. Never add features the text does not mention.',
  ].join('\n');
  const userMessage = JSON.stringify(
    { text: input.text, customer: input.customerName, projects: input.projects },
    null,
    2,
  );
  return { systemPrompt, userMessage };
};
