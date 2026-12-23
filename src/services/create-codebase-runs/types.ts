import type {
  CreateCodebaseRunRepoStatus,
  CreateCodebaseRunStage,
  CreateCodebaseRunStatus,
} from '../../model/create-codebase-run';
import type { getManagedAnthropicClient } from '../ai';

/** The AI client the stages call through `generateStructuredCompletion` (provider kept inside services/ai). */
export type CreateCodebaseAiClient = NonNullable<ReturnType<typeof getManagedAnthropicClient>>;

/** Validated body of POST /api/data/create-codebase-runs/from-update. */
export type CreateCodebaseFromUpdateInput = {
  source: string;
  externalKey: string;
  text: string;
  sentAt: string | null;
  timeZone: string | null;
};

/** A customer the customer stage may pick (My Ops Tracker CRM; drafts included, inactive left out). */
export type CodebaseCustomerOption = { id: string; name: string };

/** A software system of the customer the project stage may pick. */
export type CodebaseProjectOption = { id: string; name: string; description: string | null };

/** A project type the project type stage may pick. */
export type CodebasePresetOption = { key: string; name: string; description: string };

/** Response body (stored raw by the caller). `message` is a one-line human summary. */
export type CreateCodebaseResult = {
  runId: string;
  status: CreateCodebaseRunStatus;
  customer: { id: string | null; name: string | null; created: boolean };
  project: { id: string | null; name: string | null; created: boolean; existing: boolean };
  preset: string | null;
  repos: { role: string; name: string | null; url: string | null; status: CreateCodebaseRunRepoStatus; error: string | null }[];
  proposalId: string | null;
  message: string;
  error: string | null;
  stages: Pick<CreateCodebaseRunStage, 'stage' | 'status' | 'note' | 'error'>[];
};
