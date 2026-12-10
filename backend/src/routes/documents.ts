import { Router } from 'express';
import { database } from '../config/database.js';
import { authenticate } from '../middleware/auth.js';
import { openStoredUpload } from '../services/storage.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { parsePositiveId } from '../utils/validation.js';

const router = Router();

router.get('/:documentId/file', authenticate, asyncHandler(async (request, response, next) => {
  const documentId = parsePositiveId(request.params.documentId, 'Document ID');
  const result = await database.query(
    `SELECT d.file_path, d.doc_type
     FROM application_documents d
     JOIN applications a ON a.id = d.application_id
     WHERE d.id = $1
       AND ($2 <> 'student' OR a.student_id = $3)`,
    [documentId, request.auth!.role, request.auth!.id]
  );
  if (!result.rowCount) {
    throw new AppError(404, 'Document not found.', 'DOCUMENT_NOT_FOUND');
  }

  const { stream, contentType } = await openStoredUpload(result.rows[0].file_path);
  response.setHeader('Content-Type', contentType);
  response.setHeader('Content-Disposition', `attachment; filename="${result.rows[0].doc_type}"`);
  response.setHeader('Cache-Control', 'private, no-store');
  response.setHeader('X-Content-Type-Options', 'nosniff');
  stream.on('error', (error) => {
    if (response.headersSent) {
      response.destroy(error);
    } else {
      next(error);
    }
  });
  stream.pipe(response);
}));

export default router;
