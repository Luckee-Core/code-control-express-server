import { getTicketBuildCodePlanAiExchangeDetail } from '../../data/ticket-build-code-plan-ai-exchanges';
import { getTicketBuildCodePlanReviseAiExchangeDetail } from '../../data/ticket-build-code-plan-revise-ai-exchanges';
import type { TicketBuildCodePlanAiCallKind } from '../../model/ticket-build-code-plan-ai-call';
import type { TicketBuildCodePlanAiExchangeDetail } from '../../model/ticket-build-code-plan-ai-exchange';
import type { CanonicalDataClient } from '../canonical-data-client';
import { TicketBuildRequestError } from '../ticket-builds/ticket-build-request-error';

/** Reads one code plan AI call with its prompt and response bodies, from the kind's own tables. */
export const processGetCodePlanAiCallDetail = async (
  client: CanonicalDataClient,
  kind: TicketBuildCodePlanAiCallKind,
  exchangeId: string,
): Promise<TicketBuildCodePlanAiExchangeDetail> => {
  const detail =
    kind === 'create'
      ? await getTicketBuildCodePlanAiExchangeDetail(client, exchangeId)
      : await getTicketBuildCodePlanReviseAiExchangeDetail(client, exchangeId);
  if (!detail) throw new TicketBuildRequestError(404, 'AI call not found');
  return detail;
};
