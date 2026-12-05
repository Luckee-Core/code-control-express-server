/**
 * A short, generic example of each section, so the model mirrors the expected structure. Not about
 * any real ticket; it only shows shape and depth.
 */
export const CODE_PLAN_FORMAT_EXAMPLE = `context: "Tickets have no due date today (tickets table: migrations/008_tickets.sql; web list: src/packages/tickets/table/). Add an optional due date, show it in the list, sort by it."

flow:
  Ticket form → due date input → PUT /api/data/tickets/:id { due_date }
    → updateTicket (storage) → tickets.due_date
  Tickets table → "Due" column (sortable) → overdue in red

folder_tree:
  my-app-storage/
    migrations/036_tickets_due_date.sql          NEW  add tickets.due_date
    src/model/ticket/index.ts                    MOD  + due_date
    src/data/tickets/update-ticket.ts            MOD  write due_date
  my-app-web/
    src/packages/tickets/table/index.tsx         MOD  Due column + sort key

database:
  -- 036_tickets_due_date.sql
  ALTER TABLE tickets ADD COLUMN IF NOT EXISTS due_date DATE;
  CREATE INDEX IF NOT EXISTS idx_tickets_due_date ON tickets (due_date);

models:
  export type Ticket = { …existing fields…; due_date: string | null };

api_contracts:
  | Method | Path | Body | Response | Codes |
  | PUT | /api/data/tickets/:id | { due_date?: string | null } (YYYY-MM-DD) | { success, data: Ticket } | 200, 400 bad date, 404 |

repos[].files:
  MOD src/data/tickets/update-ticket.ts — accept due_date
    - add 'due_date' to UPDATABLE; value stays a YYYY-MM-DD string
  NEW migrations/036_tickets_due_date.sql — the DDL from database`;
