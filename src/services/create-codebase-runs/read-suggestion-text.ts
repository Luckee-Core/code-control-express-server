/** Trimmed, single-spaced string from an AI field, capped at `max`; '' when not a string. Pure. */
export const readSuggestionText = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : '';
