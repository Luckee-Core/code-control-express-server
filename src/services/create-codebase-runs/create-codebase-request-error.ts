/** A request the create-codebase service rejects with a specific HTTP status (400/404/503). */
export class CreateCodebaseRequestError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'CreateCodebaseRequestError';
    this.status = status;
  }
}
