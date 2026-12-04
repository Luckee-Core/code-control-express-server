/**
 * Parity check before flipping CONVENTIONS_SOURCE (ADR 013): calls every convention read in `local`
 * mode (code-control storage) and `conventions-manager` mode (through the gateway) and diffs them,
 * including the rendered context text and hashes agents and snapshots use.
 *
 * Usage: npx ts-node scripts/compare-convention-sources/index.ts
 * Needs the code-control storage path (gateway or direct) and MAIN_GATEWAY_URL + DISPATCHER_GATE_SECRET.
 * Exits 1 on any unexpected difference. Known, accepted differences are reported but don't fail.
 */

import dotenv from 'dotenv';
import path from 'path';

dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), '.env.local'), override: true });

import { listColumnTypes } from '../../src/data/column-types';
import { listConventionChanges, listUnpropagatedConventionChanges } from '../../src/data/convention-changes';
import { listConventionDomains } from '../../src/data/convention-domains';
import { listConventionExamples } from '../../src/data/convention-examples';
import { listConventionRoles } from '../../src/data/convention-roles';
import { listConventionSnapshots } from '../../src/data/convention-snapshots';
import { listConventionSources } from '../../src/data/convention-sources';
import { listConventionTopics } from '../../src/data/convention-topics';
import { getConventionById, listConventions } from '../../src/data/conventions';
import { listLifecycleOptions } from '../../src/data/lifecycle-options';
import { listStandardColumns } from '../../src/data/standard-columns';
import { listTableArchetypes } from '../../src/data/table-archetypes';
import { getManagedCanonicalDataClient, initializeManagedCanonicalDataClient } from '../../src/services/canonical-data-client';
import { processBuildAiContext } from '../../src/services/conventions/process-build-ai-context';
import { processGetConventionsContext } from '../../src/services/conventions/process-get-conventions-context';
import { PROPOSAL_CONVENTION_EXCLUSIONS } from '../../src/services/data-model-proposals/config';

type Mode = 'local' | 'conventions-manager';
type Outcome = { name: string; ok: boolean; known?: string; detail?: string };

const outcomes: Outcome[] = [];

const inMode = async <T>(mode: Mode, read: () => Promise<T>): Promise<T> => {
  process.env.CONVENTIONS_SOURCE = mode;
  return read();
};

/** Stable JSON (sorted object keys) so field order never counts as a difference. */
const stable = (value: unknown): string =>
  JSON.stringify(value, (_key, inner) =>
    inner && typeof inner === 'object' && !Array.isArray(inner)
      ? Object.fromEntries(Object.entries(inner as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : inner,
  );

const firstDifference = (left: unknown[], right: unknown[]): string => {
  if (left.length !== right.length) return `length ${left.length} vs ${right.length}`;
  const index = left.findIndex((row, i) => stable(row) !== stable(right[i]));
  if (index < 0) return '';
  const localRow = left[index] as Record<string, unknown>;
  const cmRow = right[index] as Record<string, unknown>;
  if (localRow && cmRow && typeof localRow === 'object' && typeof cmRow === 'object') {
    const fields = [...new Set([...Object.keys(localRow), ...Object.keys(cmRow)])].filter((field) => stable(localRow[field]) !== stable(cmRow[field]));
    const count = left.filter((row, i) => stable(row) !== stable(right[i])).length;
    return `${count} rows differ; first is row ${index}, fields: ${fields
      .map((field) => `${field}: local ${String(stable(localRow[field])).slice(0, 160)} | cm ${String(stable(cmRow[field])).slice(0, 160)}`)
      .join(' ; ')}`;
  }
  return `row ${index}: local ${stable(left[index]).slice(0, 300)} | cm ${stable(right[index]).slice(0, 300)}`;
};

/** Compare one read in both modes; `normalize` strips fields with known, accepted differences. */
const compare = async <T>(name: string, read: () => Promise<T>, normalize: (value: T) => unknown = (value) => value, known?: string) => {
  try {
    const local = normalize(await inMode('local', read));
    const cm = normalize(await inMode('conventions-manager', read));
    const ok = stable(local) === stable(cm);
    outcomes.push({
      name,
      ok,
      known,
      detail: ok ? undefined : Array.isArray(local) && Array.isArray(cm) ? firstDifference(local, cm) : `local ${stable(local).slice(0, 300)} | cm ${stable(cm).slice(0, 300)}`,
    });
  } catch (error) {
    outcomes.push({ name, ok: false, detail: `threw: ${error instanceof Error ? error.message : String(error)}` });
  }
};

const omit = <T extends Record<string, unknown>>(rows: T[], fields: string[]) =>
  rows.map((row) => Object.fromEntries(Object.entries(row).filter(([field]) => !fields.includes(field))));

const run = async (): Promise<void> => {
  initializeManagedCanonicalDataClient();
  const client = getManagedCanonicalDataClient();
  if (!client) throw new Error('Canonical data client is not configured');

  await compare('listConventionDomains', () => listConventionDomains(client));
  await compare('listConventionTopics', () => listConventionTopics(client));
  await compare('listConventions (all)', () => listConventions(client));
  await compare('listConventionRoles (all)', () => listConventionRoles(client));
  await compare('listConventionExamples (all)', () => listConventionExamples(client), (rows) => omit(rows, ['id']), 'example ids are new uuids in conventions-manager');
  await compare(
    'listConventionSources (all)',
    () => listConventionSources(client),
    (rows) => omit(rows, ['id', 'copy_count', 'variant_count']),
    'source ids are new; null copy/variant counts were imported as 1/0',
  );
  await compare('listColumnTypes', () => listColumnTypes(client));
  await compare('listStandardColumns', () => listStandardColumns(client));
  await compare('listLifecycleOptions', () => listLifecycleOptions(client));
  await compare('listTableArchetypes', () => listTableArchetypes(client));
  await compare(
    'listConventionChanges (limit 1000)',
    () => listConventionChanges(client, { limit: 1000 }),
    (rows) => omit(rows, ['source_type', 'verdict', 'cited_key']),
    'the import folded agent source types into one origin; the ledger has no verdict/cited_key columns (2 applied agent changes had them)',
  );
  await compare('listUnpropagatedConventionChanges', () => listUnpropagatedConventionChanges(client, 1000), (rows) => omit(rows, ['source_type']));
  await compare('listConventionSnapshots', () => listConventionSnapshots(client));

  const conventions = await inMode('local', () => listConventions(client));
  let mismatchedIds = 0;
  for (const convention of conventions) {
    const local = await inMode('local', () => getConventionById(client, convention.id));
    const cm = await inMode('conventions-manager', () => getConventionById(client, convention.id));
    if (stable(local) !== stable(cm)) mismatchedIds += 1;
  }
  outcomes.push({ name: `getConventionById × ${conventions.length}`, ok: mismatchedIds === 0, detail: mismatchedIds ? `${mismatchedIds} differ` : undefined });

  const domains = await inMode('local', () => listConventionDomains(client));
  const roleKeys = [...new Set((await inMode('local', () => listConventionRoles(client))).map((row) => row.role_key))].sort();
  for (const domain of domains) {
    for (const roleKey of [null, ...roleKeys]) {
      await compare(`context text+hash ${domain.key} × ${roleKey ?? '(all roles)'}`, () => processGetConventionsContext(client, { domainKey: domain.key, roleKey }), (context) => ({
        text: context.text,
        hash: context.hash,
      }));
      if (roleKey) {
        await compare(`ai-context text+hash ${domain.key} × ${roleKey}`, () => processBuildAiContext(client, { domain_key: domain.key, role_key: roleKey }));
      }
    }
  }
  await compare(
    'proposal context (data_model × storage, proposal exclusions)',
    () => processGetConventionsContext(client, { domainKey: 'data_model', roleKey: 'storage', exclude: PROPOSAL_CONVENTION_EXCLUSIONS }),
    (context) => ({ text: context.text, hash: context.hash }),
  );

  const failed = outcomes.filter((outcome) => !outcome.ok);
  for (const outcome of outcomes) {
    const mark = outcome.ok ? '✅' : '❌';
    console.log(`${mark} ${outcome.name}${outcome.known ? `  (ignoring: ${outcome.known})` : ''}${outcome.detail ? `\n     ${outcome.detail}` : ''}`);
  }
  console.log(`\n${outcomes.length - failed.length}/${outcomes.length} match`);
  process.exit(failed.length > 0 ? 1 : 0);
};

run().catch((error: unknown) => {
  console.error('❌ Parity check crashed:', error);
  process.exit(1);
});
