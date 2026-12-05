import { CODE_PLAN_SECTIONS } from './code-plan-sections';

/** Structured-output JSON Schema for the create and revise code plan prompts (same output). */
export const CODE_PLAN_SCHEMA: Record<string, unknown> = {
  type: 'object',
  additionalProperties: false,
  required: ['summary', ...CODE_PLAN_SECTIONS.map((section) => section.key), 'missing_roles_note', 'repos'],
  properties: {
    summary: { type: 'string' },
    ...Object.fromEntries(CODE_PLAN_SECTIONS.map((section) => [section.key, { type: 'string' }])),
    missing_roles_note: { type: 'string' },
    repos: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['software_system_repo_id', 'changes_needed', 'files', 'verification'],
        properties: {
          software_system_repo_id: { type: 'string' },
          changes_needed: { type: 'boolean' },
          files: { type: 'string' },
          verification: { type: 'string' },
        },
      },
    },
  },
};
