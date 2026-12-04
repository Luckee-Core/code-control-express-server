import { readConventionsManagerWebUrl } from './config';

/**
 * Thrown by code-control's convention write paths when CONVENTIONS_SOURCE=conventions-manager:
 * conventions are edited in Conventions Manager, and code-control only reads them.
 */
export class ConventionsReadOnlyError extends Error {
  readonly editUrl: string | null;

  constructor(operation: string) {
    super(`Conventions are edited in Conventions Manager; code-control is read-only (${operation})`);
    this.name = 'ConventionsReadOnlyError';
    this.editUrl = readConventionsManagerWebUrl();
  }
}
