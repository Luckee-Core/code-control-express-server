import type { MigrationSource, MigrationsSchema } from '../../model/schema-introspection';
import { invokeCanonicalDataOperation, type CanonicalDataClient } from '../../services/canonical-data-client';

/** Replaying a long migration history can take longer than a normal storage call. */
const INTROSPECT_TIMEOUT_MS = 120_000;

/**
 * Replays a project's migrations in storage's import scratch database and returns the tables. (Storage Express invoke)
 */
export const introspectMigrationsSchema = async (
  client: CanonicalDataClient,
  migrations: MigrationSource[],
): Promise<MigrationsSchema> =>
  invokeCanonicalDataOperation<MigrationsSchema>(client, 'introspectMigrationsSchema', [migrations], {
    timeoutMs: INTROSPECT_TIMEOUT_MS,
  });
