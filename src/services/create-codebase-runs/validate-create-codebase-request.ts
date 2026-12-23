import {
  MAX_EXTERNAL_KEY_CHARS,
  MAX_SOURCE_CHARS,
  MAX_TEXT_CHARS,
  MAX_TIME_ZONE_CHARS,
} from './config';
import { CreateCodebaseRequestError } from './create-codebase-request-error';
import type { CreateCodebaseFromUpdateInput } from './types';

const readRequired = (body: Record<string, unknown>, field: string, max: number): string => {
  const value = body[field];
  if (typeof value !== 'string' || !value.trim()) {
    throw new CreateCodebaseRequestError(400, `${field} is required`);
  }
  const trimmed = value.trim();
  if (trimmed.length > max) {
    throw new CreateCodebaseRequestError(400, `${field} must be at most ${max} characters`);
  }
  return trimmed;
};

const isTimeZone = (value: string): boolean => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

/**
 * Validates POST /api/data/create-codebase-runs/from-update: `{ source, externalKey, text, sentAt?, timeZone? }`
 * (the body Status Update Manager sends every target). Throws CreateCodebaseRequestError(400). Pure.
 */
export const validateCreateCodebaseRequest = (body: unknown): CreateCodebaseFromUpdateInput => {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new CreateCodebaseRequestError(400, 'Body must be a JSON object');
  }
  const fields = body as Record<string, unknown>;
  const source = readRequired(fields, 'source', MAX_SOURCE_CHARS);
  const externalKey = readRequired(fields, 'externalKey', MAX_EXTERNAL_KEY_CHARS);
  const text = readRequired(fields, 'text', MAX_TEXT_CHARS);

  let sentAt: string | null = null;
  if (fields.sentAt !== undefined && fields.sentAt !== null) {
    const parsed = typeof fields.sentAt === 'string' ? new Date(fields.sentAt) : null;
    if (!parsed || Number.isNaN(parsed.getTime())) {
      throw new CreateCodebaseRequestError(400, 'sentAt must be an ISO date-time');
    }
    sentAt = parsed.toISOString();
  }

  let timeZone: string | null = null;
  if (fields.timeZone !== undefined && fields.timeZone !== null) {
    const value = typeof fields.timeZone === 'string' ? fields.timeZone.trim() : '';
    if (!value || value.length > MAX_TIME_ZONE_CHARS || !isTimeZone(value)) {
      throw new CreateCodebaseRequestError(400, 'timeZone must be an IANA time zone');
    }
    timeZone = value;
  }

  return { source, externalKey, text, sentAt, timeZone };
};
