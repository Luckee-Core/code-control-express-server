import type { TicketBuildCodePlanAiExchangeSummary } from './ticket-build-code-plan-ai-exchange';

/** Which prompt made a code plan AI call (each has its own tables; ADR 013). */
export type TicketBuildCodePlanAiCallKind = 'create' | 'revise';

/** One AI call for a code plan, from either trio, tagged with its prompt (list view). */
export type TicketBuildCodePlanAiCall = TicketBuildCodePlanAiExchangeSummary & {
  kind: TicketBuildCodePlanAiCallKind;
};
