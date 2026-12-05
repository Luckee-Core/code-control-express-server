const MIGRATION_NUMBER = /^migrations\/(\d+)[_-][^/]*\.sql$/;

/** One more than the highest numbered migrations/NNN_*.sql in a repo tree (1 when there is none). */
export const nextMigrationNumber = (paths: Iterable<string>): number => {
  let highest = 0;
  for (const path of paths) {
    const match = path.match(MIGRATION_NUMBER);
    if (match) highest = Math.max(highest, Number(match[1]));
  }
  return highest + 1;
};

/** migrations/{NNN}_{slug}.sql with the number padded to three digits. */
export const migrationPath = (number: number, slug: string): string => `migrations/${String(number).padStart(3, '0')}_${slug}.sql`;
