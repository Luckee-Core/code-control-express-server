/** An error with the HTTP status the change routes should answer with. */
export class ChangeRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ChangeRequestError';
  }
}
