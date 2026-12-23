import { recordCreateCodebaseProjectAiExchange } from '../../data/create-codebase-project-ai-exchanges';
import { getSoftwareSystemsByCustomerId } from '../../data/software-systems';
import type { CreateCodebaseRun } from '../../model/create-codebase-run';
import type { CanonicalDataClient } from '../canonical-data-client';
import { PROJECT_PROMPT_TYPE } from './config';
import {
  buildCodebaseProjectPrompt,
  CODEBASE_PROJECT_SCHEMA,
  decideCodebaseProject,
  parseCodebaseProjectResponse,
} from './project-stage';
import { runCodebasePrompt } from './run-codebase-prompt';
import type { CodebaseProjectOption, CreateCodebaseAiClient } from './types';

export type ResolvedCodebaseProject =
  | { kind: 'existing'; project: CodebaseProjectOption; note: string }
  | { kind: 'create'; name: string; description: string; note: string }
  | { kind: 'failed'; error: string };

/**
 * Project stage. The AI only suggests (project prompt, its own trio) from the customer's software systems:
 * an existing one → the run stops with already_exists; a new name with the same slug as one of them → also
 * already_exists; else a name and description to create. AI failure or no usable name → failed.
 */
export const resolveCodebaseProject = async (
  client: CanonicalDataClient,
  ai: CreateCodebaseAiClient,
  run: CreateCodebaseRun,
  customer: { id: string; name: string },
): Promise<ResolvedCodebaseProject> => {
  const systems = await getSoftwareSystemsByCustomerId(client, customer.id);
  const projects: CodebaseProjectOption[] = systems.map((system) => ({
    id: system.id,
    name: system.name,
    description: system.description ?? null,
  }));

  const { systemPrompt, userMessage } = buildCodebaseProjectPrompt({ text: run.input_text, customerName: customer.name, projects });
  const outcome = await runCodebasePrompt({
    ai,
    promptType: PROJECT_PROMPT_TYPE,
    systemPrompt,
    userMessage,
    schema: CODEBASE_PROJECT_SCHEMA,
    parse: (json) => parseCodebaseProjectResponse(json, { projectIds: projects.map((project) => project.id) }),
    record: (call) => recordCreateCodebaseProjectAiExchange(client, { ...call, create_codebase_run_id: run.id }),
    label: 'project',
  });
  if (!outcome.ok) return { kind: 'failed', error: `Project AI call failed: ${outcome.error}` };

  const decision = decideCodebaseProject(outcome.value, projects);
  switch (decision.kind) {
    case 'existing':
      return {
        kind: 'existing',
        project: decision.project,
        note: decision.matchedByName
          ? `A software system named "${decision.project.name}" already exists for ${customer.name}`
          : `The text refers to the existing software system "${decision.project.name}"`,
      };
    case 'create':
      return { kind: 'create', name: decision.name, description: decision.description, note: `New software system "${decision.name}"` };
    case 'invalid':
      return { kind: 'failed', error: `Project AI answer was not usable: ${decision.reason}` };
  }
};
