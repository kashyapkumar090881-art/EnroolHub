import { AppError } from './app-error.js';
import type { requiredDocumentTypes } from './validation.js';

type RequiredDocumentType = (typeof requiredDocumentTypes)[number];

const allowedMimeTypes: Record<RequiredDocumentType, readonly string[]> = {
  id_proof: ['application/pdf', 'image/jpeg', 'image/png'],
  grade_10_marksheet: ['application/pdf', 'image/jpeg', 'image/png'],
  grade_12_marksheet: ['application/pdf', 'image/jpeg', 'image/png'],
  passport_photo: ['image/jpeg', 'image/png']
};

export function validateDocumentMime(
  documentType: RequiredDocumentType,
  declaredMimeType: string,
  detectedMimeType: string | undefined
): void {
  const allowedTypes = allowedMimeTypes[documentType];
  if (!allowedTypes.includes(declaredMimeType)) {
    throw new AppError(
      415,
      `The ${documentType} file must be one of: ${allowedTypes.join(', ')}.`,
      'UNSUPPORTED_FILE_TYPE'
    );
  }
  if (detectedMimeType !== declaredMimeType) {
    throw new AppError(415, 'The file contents do not match an accepted file type.', 'INVALID_FILE_CONTENT');
  }
}
