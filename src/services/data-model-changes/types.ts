import type { AgentRun } from '../../model/agent-run';
import type { DataModelDelivery } from '../../model/data-model-delivery';
import type { DataModelProposal, ProposedTable } from '../../model/data-model-proposal';
import type { SoftwareSystemRepo } from '../../model/software-system-repo';
import type { CodegenRole } from '../codegen';
import type { RenderColumn } from '../codegen/types';

/** Column properties a change can touch (compared on the resolved SQL column). */
export type ColumnChangeField =
  | 'type'
  | 'nullable'
  | 'default_sql'
  | 'enum_values'
  | 'references_table'
  | 'on_delete'
  | 'is_unique'
  | 'is_indexed';

export type ColumnChange =
  | { kind: 'added'; column: RenderColumn }
  | { kind: 'dropped'; column: RenderColumn }
  | { kind: 'renamed'; from: string; column: RenderColumn; before: RenderColumn; changed: ColumnChangeField[] }
  | { kind: 'changed'; column: RenderColumn; before: RenderColumn; changed: ColumnChangeField[] };

export type TableChange =
  | { kind: 'added'; table: ProposedTable; columns: RenderColumn[] }
  | { kind: 'dropped'; table: ProposedTable; columns: RenderColumn[] }
  | {
      kind: 'changed';
      table: ProposedTable;
      before: ProposedTable;
      /** Previous name when the table is renamed. */
      renamed_from: string | null;
      lifecycle_changed: boolean;
      columns: ColumnChange[];
    };

/** What implementing a version on top of the delivered one changes. */
export type DataModelChangeSet = {
  from_version: number;
  to_version: number;
  tables: TableChange[];
  has_drops: boolean;
  is_empty: boolean;
};

export type ChangeIssue = { severity: 'error' | 'warning'; table: string; column: string; message: string };

export type ImpactMatch = { line: number; text: string; identifiers: string[] };

/** A file that uses something the change touches. entity: names the table/model; related: imports such a file. */
export type ImpactFile = { path: string; reason: 'entity' | 'related'; matches: ImpactMatch[] };

/** Text of a repo's source files at one commit. */
export type RepoSource = {
  files: Map<string, string>;
  /** Source paths not read (over the file or byte cap). */
  omitted: string[];
};

/** Names the impact and leftover scans look for. */
export type ImpactIdentifiers = {
  /** Per affected table. */
  tables: Array<{
    /** Delivered (old) table name. */
    table: string;
    /** New table name ('' when dropped). */
    new_table: string;
    entity: string;
    type_names: string[];
    operations: string[];
    /** Old column names that were renamed or dropped (every use must change). */
    gone_fields: string[];
    /** Columns whose type, nullability or values changed (uses may need updates). */
    changed_fields: string[];
    removed_enum_values: string[];
    /** Names that appear in code and must change (old table name when renamed/dropped; types and operations when dropped). */
    edit_words: string[];
    /** gone field → identifiers of other tables that still have a column with that name (table, types, operations). */
    field_owners: Record<string, string[]>;
  }>;
};

/** A file Code Control writes itself (same bytes the AI must not touch). */
export type SharedFile = { path: string; content: string | null; reason: string };

export type SharedFiles = {
  files: SharedFile[];
  migration_path: string | null;
  /** Problems building the shared files (e.g. a model file without a row type). */
  issues: ChangeIssue[];
};

/** GET /api/data/data-model-changes?proposal_id= */
export type DataModelChangeView = {
  target: Pick<DataModelProposal, 'id' | 'version' | 'status'>;
  baseline: Pick<DataModelProposal, 'id' | 'version' | 'origin'> | null;
  change: DataModelChangeSet | null;
  issues: ChangeIssue[];
  migration: { path: string; sql: string } | null;
  repos: Array<{
    role: CodegenRole;
    repo: SoftwareSystemRepo | null;
    delivery: DataModelDelivery | null;
    run: AgentRun | null;
  }>;
  all_merged: boolean;
};
