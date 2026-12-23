/**
 * Pure checks for "Create codebase" from a status update (ADR 018): body validation, the three prompts'
 * parsers (the model only suggests), the deterministic customer / project decisions and the response body.
 * No network, storage or AI.
 *
 * Usage: npx ts-node scripts/verify-create-codebase-stages.ts
 */
import { buildCodebaseMessage } from '../src/services/create-codebase-runs/build-codebase-message';
import { CreateCodebaseRequestError } from '../src/services/create-codebase-runs/create-codebase-request-error';
import {
  buildCodebaseCustomerPrompt,
  decideCodebaseCustomer,
  parseCodebaseCustomerResponse,
} from '../src/services/create-codebase-runs/customer-stage';
import { describeCreateCodebaseRun } from '../src/services/create-codebase-runs/describe-create-codebase-run';
import { decideCodebaseProject, parseCodebaseProjectResponse } from '../src/services/create-codebase-runs/project-stage';
import { buildCodebaseProjectTypePrompt, parseCodebaseProjectTypeResponse } from '../src/services/create-codebase-runs/project-type-stage';
import { isSameCodebaseName, toCodebaseNameSlug } from '../src/services/create-codebase-runs/to-codebase-name-slug';
import { validateCreateCodebaseRequest } from '../src/services/create-codebase-runs/validate-create-codebase-request';
import type { CreateCodebaseRun, CreateCodebaseRunRepo } from '../src/model/create-codebase-run';

let failures = 0;
const check = (condition: boolean, label: string): void => {
  if (condition) {
    console.log(`  ok  ${label}`);
  } else {
    failures += 1;
    console.error(`  FAIL ${label}`);
  }
};
const rejects = (fn: () => unknown, status: number, label: string): void => {
  try {
    fn();
    check(false, label);
  } catch (error) {
    check(error instanceof CreateCodebaseRequestError && error.status === status, label);
  }
};

const TEXT = 'start a new standard codebase for WomenHeart called expo inventory: tracks booth inventory, shipments and who checked items out';
const WOMENHEART = { id: '11111111-1111-4111-8111-111111111111', name: 'WomenHeart' };
const ACME = { id: '22222222-2222-4222-8222-222222222222', name: 'Acme Co' };
const CUSTOMERS = [WOMENHEART, ACME];

console.log('validate');
{
  const ok = validateCreateCodebaseRequest({ source: ' status-update-manager ', externalKey: 'abc', text: TEXT, sentAt: '2026-12-23T15:00:00Z', timeZone: 'America/Chicago' });
  check(ok.source === 'status-update-manager' && ok.externalKey === 'abc' && ok.sentAt === '2026-12-23T15:00:00.000Z' && ok.timeZone === 'America/Chicago', 'valid body is trimmed and normalized');
  const minimal = validateCreateCodebaseRequest({ source: 's', externalKey: 'k', text: 't' });
  check(minimal.sentAt === null && minimal.timeZone === null, 'sentAt and timeZone are optional');
  rejects(() => validateCreateCodebaseRequest(null), 400, 'null body → 400');
  rejects(() => validateCreateCodebaseRequest({ externalKey: 'k', text: 't' }), 400, 'missing source → 400');
  rejects(() => validateCreateCodebaseRequest({ source: 's', text: 't' }), 400, 'missing externalKey → 400');
  rejects(() => validateCreateCodebaseRequest({ source: 's', externalKey: 'k', text: '   ' }), 400, 'blank text → 400');
  rejects(() => validateCreateCodebaseRequest({ source: 's', externalKey: 'k', text: 'x'.repeat(4001) }), 400, 'text over 4000 → 400');
  rejects(() => validateCreateCodebaseRequest({ source: 's', externalKey: 'k', text: 't', sentAt: 'yesterday' }), 400, 'bad sentAt → 400');
  rejects(() => validateCreateCodebaseRequest({ source: 's', externalKey: 'k', text: 't', timeZone: 'Mars/Base' }), 400, 'bad timeZone → 400');
}

console.log('slug');
check(toCodebaseNameSlug("Expo's Inventory!") === 'expos-inventory', 'slug strips apostrophes and punctuation');
check(toCodebaseNameSlug('  Expo  Inventory ') === toCodebaseNameSlug('expo-inventory'), 'slug matches across spacing and dashes');
check(isSameCodebaseName('Women Heart', 'WomenHeart') && !isSameCodebaseName('', '') && !isSameCodebaseName('Expo', 'Expo Inventory'), 'same name ignores spacing; empty never matches');

console.log('customer stage');
{
  const ids = { customerIds: CUSTOMERS.map((customer) => customer.id) };
  const prompt = buildCodebaseCustomerPrompt({ text: TEXT, customers: CUSTOMERS });
  check(prompt.userMessage.includes(WOMENHEART.id) && prompt.systemPrompt.includes('"new" ONLY'), 'prompt lists customers and the create-only-when-asked rule');
  const existing = parseCodebaseCustomerResponse({ decision: 'existing', customerId: WOMENHEART.id, newCustomerName: 'x', reason: 'named' }, ids);
  check(existing.decision === 'existing' && existing.newCustomerName === '', 'existing keeps a listed id and clears the name');
  check(parseCodebaseCustomerResponse({ decision: 'existing', customerId: 'made-up', newCustomerName: '', reason: '' }, ids).decision === 'none', 'unknown id → none');
  check(parseCodebaseCustomerResponse({ decision: 'new', customerId: '', newCustomerName: '  ', reason: '' }, ids).decision === 'none', 'new without a name → none');
  check(parseCodebaseCustomerResponse('garbage', ids).decision === 'none', 'malformed → none');

  const pick = decideCodebaseCustomer(existing, CUSTOMERS);
  check(pick.kind === 'existing' && pick.customer.id === WOMENHEART.id && !pick.matchedByName, 'existing → that customer');
  const sameName = decideCodebaseCustomer({ decision: 'new', customerId: '', newCustomerName: 'women heart', reason: '' }, CUSTOMERS);
  check(sameName.kind === 'existing' && sameName.customer.id === WOMENHEART.id, 'new "women heart" is the existing WomenHeart → reuse it');
  const slugMatch = decideCodebaseCustomer({ decision: 'new', customerId: '', newCustomerName: 'acme-co', reason: '' }, CUSTOMERS);
  check(slugMatch.kind === 'existing' && slugMatch.customer.id === ACME.id && slugMatch.matchedByName, 'new with the slug of an existing customer → reuse it');
  const create = decideCodebaseCustomer({ decision: 'new', customerId: '', newCustomerName: "Pat's Bakery", reason: '' }, CUSTOMERS);
  check(create.kind === 'create' && create.name === "Pat's Bakery", 'new unknown name → create');
  check(decideCodebaseCustomer({ decision: 'none', customerId: '', newCustomerName: '', reason: '' }, CUSTOMERS).kind === 'none', 'none → none');
}

console.log('project stage');
{
  const projects = [{ id: '33333333-3333-4333-8333-333333333333', name: 'Expo Inventory', description: null }];
  const ids = { projectIds: projects.map((project) => project.id) };
  const fresh = parseCodebaseProjectResponse({ decision: 'new', softwareSystemId: '', name: ' Booth   Tracker ', description: 'Tracks booths.', reason: 'new app' }, ids);
  check(fresh.decision === 'new' && fresh.name === 'Booth Tracker', 'new keeps a cleaned name');
  const known = parseCodebaseProjectResponse({ decision: 'existing', softwareSystemId: projects[0].id, name: '', description: '', reason: '' }, ids);
  check(known.decision === 'existing', 'existing keeps a listed id');
  const unknownWithName = parseCodebaseProjectResponse({ decision: 'existing', softwareSystemId: 'nope', name: 'Other', description: '', reason: '' }, ids);
  check(unknownWithName.decision === 'new', 'unknown id with a name → new');
  check(parseCodebaseProjectResponse({ decision: 'new', softwareSystemId: '', name: '', description: '', reason: '' }, ids).decision === 'invalid', 'no name → invalid');

  const create = decideCodebaseProject(fresh, projects);
  check(create.kind === 'create' && create.name === 'Booth Tracker' && create.description === 'Tracks booths.', 'new name → create with name and description');
  const exists = decideCodebaseProject(known, projects);
  check(exists.kind === 'existing' && !exists.matchedByName, 'existing → already exists');
  const sameSlug = decideCodebaseProject({ decision: 'new', name: 'expo-inventory', description: '', reason: '' }, projects);
  check(sameSlug.kind === 'existing' && sameSlug.matchedByName, 'new with an existing name → already exists (no duplicate)');
  check(decideCodebaseProject({ decision: 'invalid', reason: 'x' }, projects).kind === 'invalid', 'invalid → invalid');
}

console.log('project type stage');
{
  const presets = [
    { key: 'standard', name: 'Standard', description: 'Core stack' },
    { key: 'supabase_customer', name: 'Supabase Customer', description: 'Per customer on Supabase' },
  ];
  const keys = { presetKeys: presets.map((preset) => preset.key) };
  const prompt = buildCodebaseProjectTypePrompt({ text: TEXT, presets });
  check(prompt.systemPrompt.includes('Supabase') && prompt.userMessage.includes('supabase_customer'), 'prompt lists presets and the Supabase rule');
  check(parseCodebaseProjectTypeResponse({ presetKey: 'supabase_customer', reason: 'says supabase' }, keys).presetKey === 'supabase_customer', 'listed key is kept');
  const unknown = parseCodebaseProjectTypeResponse({ presetKey: 'none', reason: '' }, keys);
  check(unknown.presetKey === 'standard' && unknown.defaulted, 'unlisted key (none) → standard');
  check(parseCodebaseProjectTypeResponse({}, keys).presetKey === 'standard', 'malformed → standard');
}

console.log('response body');
{
  const run: CreateCodebaseRun = {
    id: '44444444-4444-4444-8444-444444444444',
    source: 'status-update-manager',
    external_key: 'k',
    input_text: TEXT,
    sent_at: null,
    time_zone: null,
    status: 'completed_with_errors',
    current_stage: null,
    customer_id: WOMENHEART.id,
    customer_name: 'WomenHeart',
    customer_created: false,
    software_system_id: '55555555-5555-4555-8555-555555555555',
    software_system_name: 'Expo Inventory',
    software_system_existing: false,
    setup_preset_key: 'standard',
    proposal_id: '66666666-6666-4666-8666-666666666666',
    message: '',
    error: null,
    started_at: '2026-12-23T00:00:00Z',
    finished_at: '2026-12-23T00:01:00Z',
    created_at: '2026-12-23T00:00:00Z',
    updated_at: '2026-12-23T00:01:00Z',
  };
  const repo = (role: string, status: CreateCodebaseRunRepo['status'], error: string | null): CreateCodebaseRunRepo => ({
    id: role,
    run_id: run.id,
    role,
    role_name: role,
    status,
    repo_name: status === 'created' ? `expo-inventory-${role}` : null,
    repo_url: status === 'created' ? `https://github.com/Luckee-Core/expo-inventory-${role}` : null,
    error,
    created_at: run.created_at,
    updated_at: run.updated_at,
  });
  const repos = [repo('storage', 'created', null), repo('web', 'template_missing', 'GITHUB_TEMPLATE_WEB is not set')];
  const message = buildCodebaseMessage(run, repos);
  check(message.includes('"Expo Inventory"') && message.includes('1 GitHub repo') && message.includes('web (GITHUB_TEMPLATE_WEB is not set)'), 'completed_with_errors message names the failed repo');
  const body = describeCreateCodebaseRun({ ...run, message }, [], repos);
  check(
    body.runId === run.id && body.project.created && !body.project.existing && body.preset === 'standard' && body.repos.length === 2 && body.proposalId === run.proposal_id && body.message === message,
    'response body has runId, project, preset, repos, proposalId, message',
  );
  const running = describeCreateCodebaseRun({ ...run, status: 'running', current_stage: 'apply_preset', message: '' }, [], []);
  check(running.message.includes('now: GitHub repos') && running.message.includes(run.id), 'running message is live and names the stage and run');
  check(buildCodebaseMessage({ ...run, status: 'needs_customer' }, []).startsWith('Needs a customer'), 'needs_customer message');
  const failed = buildCodebaseMessage({ ...run, status: 'failed', error: 'boom', proposal_id: null }, repos, 'data_model');
  check(failed.includes('data model draft stage: boom') && failed.includes('Retry resumes'), 'failed message names the stage and says retry resumes');
}

if (failures > 0) {
  console.error(`\n❌ ${failures} check(s) failed`);
  process.exit(1);
}
console.log('\n✅ All create-codebase checks passed');
