/** Structured-output JSON Schema for the create-codebase project type prompt. */
export const CODEBASE_PROJECT_TYPE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['presetKey', 'reason'],
  properties: {
    presetKey: { type: 'string' },
    reason: { type: 'string' },
  },
};
