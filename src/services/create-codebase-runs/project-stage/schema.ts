/** Structured-output JSON Schema for the create-codebase project prompt. */
export const CODEBASE_PROJECT_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['decision', 'softwareSystemId', 'name', 'description', 'reason'],
  properties: {
    decision: { type: 'string', enum: ['existing', 'new'] },
    softwareSystemId: { type: 'string' },
    name: { type: 'string' },
    description: { type: 'string' },
    reason: { type: 'string' },
  },
};
