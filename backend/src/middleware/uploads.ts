import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';

const temporaryDirectory = path.resolve(env.TEMP_UPLOAD_DIR);
mkdirSync(temporaryDirectory, { recursive: true });

const acceptedMimeTypes = new Set(['application/pdf', 'image/jpeg', 'image/png']);

export const uploadDocument = multer({
  storage: multer.diskStorage({
    destination: temporaryDirectory,
    filename: (_request, _file, callback) => callback(null, randomUUID())
  }),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (!acceptedMimeTypes.has(file.mimetype)) {
      callback(new AppError(415, 'Only PDF, JPEG, and PNG documents are accepted.', 'UNSUPPORTED_FILE_TYPE'));
      return;
    }
    callback(null, true);
  }
});
