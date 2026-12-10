import { z } from 'zod';
import { AppError } from './app-error.js';

export const roles = ['student', 'reviewer', 'admin'] as const;
export const applicationStatuses = [
  'draft',
  'submitted',
  'under_review',
  'action_required',
  'approved',
  'rejected',
  'waitlisted'
] as const;
export const documentStatuses = ['pending', 'verified', 'rejected'] as const;
export const requiredDocumentTypes = [
  'id_proof',
  'grade_10_marksheet',
  'grade_12_marksheet',
  'passport_photo'
] as const;

export const positiveId = z.string().refine(
  (value) => /^[1-9]\d*$/.test(value) && BigInt(value) <= 9223372036854775807n,
  'Must be a positive integer ID.'
);
export const jsonObjectSchema = z.record(z.string(), z.unknown());

export function parsePositiveId(value: string | string[] | undefined, fieldName = 'ID'): string {
  if (typeof value !== 'string') {
    throw new AppError(400, `${fieldName} must be a positive integer.`, 'VALIDATION_ERROR');
  }
  const parsed = positiveId.safeParse(value);
  if (!parsed.success) {
    throw new AppError(400, `${fieldName} must be a positive integer.`, 'VALIDATION_ERROR');
  }
  return parsed.data;
}
