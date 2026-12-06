import type { DataModelDelivery } from '../../model/data-model-delivery';

/**
 * True when a repo's data access is hand-written: something was recorded by "Import current data
 * model" and Code Control never merged a CRUD PR of its own there. Such repos get CRUD for new tables
 * from Data model changes, never a template update from the API tab (ADR 016).
 */
export const hasHandWrittenCrud = (history: DataModelDelivery[]): boolean => {
  const merged = history.filter((delivery) => delivery.status === 'merged');
  const imported = merged.some((delivery) => delivery.delivery_source === 'import');
  const generatedCrud = merged.some((delivery) => (delivery.kind ?? 'model') === 'crud' && delivery.delivery_source === 'pr');
  return imported && !generatedCrud;
};
