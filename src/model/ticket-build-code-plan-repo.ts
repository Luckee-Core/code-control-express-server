/** Row in ticket_build_code_plan_repos: one repo's file plan inside a code plan version. */
export type TicketBuildCodePlanRepo = {
  id: string;
  ticket_build_code_plan_id: string;
  ticket_build_repo_id: string;
  position: number;
  changes_needed: boolean;
  /** Every file: `NEW|MOD|DEL path — what changes`, with bullets. */
  files_md: string;
  /** This repo's verification commands and checks. */
  verification_md: string;
  created_at: string;
  updated_at: string;
};

export type CreateTicketBuildCodePlanRepoInput = {
  ticket_build_code_plan_id: string;
  ticket_build_repo_id: string;
  position: number;
  changes_needed: boolean;
  files_md: string;
  verification_md: string;
};
