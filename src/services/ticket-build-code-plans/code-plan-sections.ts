import type { TicketBuildCodePlanSectionColumn } from '../../model/ticket-build-code-plan';

/** One plan section: its output-schema key, its column and its heading, in plan order. */
export type CodePlanSection = {
  key: string;
  column: TicketBuildCodePlanSectionColumn;
  heading: string;
};

/** The sections of an exhaustive code plan, in the order they are written and shown. */
export const CODE_PLAN_SECTIONS: CodePlanSection[] = [
  { key: 'context', column: 'context_md', heading: 'Context' },
  { key: 'flow', column: 'flow_md', heading: 'Flow' },
  { key: 'folder_tree', column: 'folder_tree_md', heading: 'Folder tree' },
  { key: 'database', column: 'database_md', heading: 'Database' },
  { key: 'models', column: 'models_md', heading: 'Models' },
  { key: 'storage_operations', column: 'storage_operations_md', heading: 'Storage operations' },
  { key: 'api_contracts', column: 'api_contracts_md', heading: 'API contracts' },
  { key: 'web_state', column: 'web_state_md', heading: 'Web state' },
  { key: 'ai_prompts', column: 'ai_prompts_md', heading: 'AI prompts' },
  { key: 'implementation_order', column: 'implementation_order_md', heading: 'Implementation order' },
  { key: 'verification', column: 'verification_md', heading: 'Verification' },
  { key: 'out_of_scope', column: 'out_of_scope_md', heading: 'Out of scope' },
];
