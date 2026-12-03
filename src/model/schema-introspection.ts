/** One migration file to replay: file name (sort order) and its SQL. */
export type MigrationSource = {
  name: string;
  sql: string;
};

/** A migration that was not replayed, and why. */
export type SkippedMigration = {
  name: string;
  reason: string;
};

export type IntrospectedColumn = {
  name: string;
  /** information_schema data_type, e.g. text, uuid, timestamp with time zone, ARRAY. */
  data_type: string;
  /** pg type name, e.g. text, _text, int4, timestamptz. */
  udt_name: string;
  nullable: boolean;
  /** Column default expression, '' when none. */
  default_sql: string;
};

export type IntrospectedForeignKey = {
  column: string;
  references_table: string;
  references_column: string;
  /** cascade | set_null | restrict | none (Postgres NO ACTION). */
  on_delete: 'cascade' | 'set_null' | 'restrict' | 'none';
};

/** A single-column CHECK (col IN (...)) / (col = ANY (ARRAY[...])): the column's allowed values. */
export type IntrospectedEnumCheck = {
  column: string;
  values: string[];
};

export type IntrospectedTable = {
  name: string;
  columns: IntrospectedColumn[];
  primary_key: string[];
  /** Column lists of UNIQUE constraints and unique indexes. */
  unique: string[][];
  foreign_keys: IntrospectedForeignKey[];
  enum_checks: IntrospectedEnumCheck[];
  /** Column lists of non-unique, non-primary indexes (expression indexes omitted). */
  indexes: string[][];
};

/** Result of introspectMigrationsSchema. */
export type MigrationsSchema = {
  tables: IntrospectedTable[];
  applied: string[];
  skipped: SkippedMigration[];
};
