/** Row in software_systems. */
export type SoftwareSystem = {
  id: string;
  customer_id: string;
  name: string;
  description: string | null;
  is_active?: boolean;
  /** setup_presets.key chosen at creation (null for projects created before types existed). */
  setup_preset_key?: string | null;
  /** When the first Dispatcher delivery went out (storage migration 130); null while the project has no dispatcher. */
  dispatcher_delivered_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type CreateSoftwareSystemInput = {
  customer_id: string;
  name: string;
  description?: string | null;
  setup_preset_key?: string | null;
};

export type UpdateSoftwareSystemInput = {
  name?: string;
  description?: string | null;
  setup_preset_key?: string | null;
  dispatcher_delivered_at?: string | null;
};
