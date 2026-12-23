/** Structured-output JSON Schema for the create-codebase customer prompt. */
export const CODEBASE_CUSTOMER_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['decision', 'customerId', 'newCustomerName', 'reason'],
  properties: {
    decision: { type: 'string', enum: ['existing', 'new', 'none'] },
    customerId: { type: 'string' },
    newCustomerName: { type: 'string' },
    reason: { type: 'string' },
  },
};
