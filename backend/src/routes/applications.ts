import { Router } from 'express';
import { fileTypeFromFile } from 'file-type';
import { z } from 'zod';
import { database } from '../config/database.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { uploadDocument } from '../middleware/uploads.js';
import { validateBody } from '../middleware/validation.js';
import { deleteStoredUpload, removeTemporaryUpload, storeUpload } from '../services/storage.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { rollbackTransaction } from '../utils/database.js';
import { validateDocumentMime } from '../utils/document-validation.js';
import {
  jsonObjectSchema,
  parsePositiveId,
  requiredDocumentTypes
} from '../utils/validation.js';

const router = Router();

const draftSchema = z.object({
  program_id: z.number().int().positive().safe(),
  personal_details: jsonObjectSchema,
  academic_details: jsonObjectSchema
});

const personalDetailsSchema = z.object({
  full_name: z.string().trim().min(2),
  date_of_birth: z.string().date(),
  phone: z.string().trim().min(7),
  address: z.string().trim().min(5)
});

const academicDetailsSchema = z.object({
  school: z.string().trim().min(2),
  board: z.string().trim().min(2),
  graduation_year: z.number().int().min(1900).max(2200),
  percentage: z.number().min(0).max(100)
});

router.use(authenticate, requireRoles('student'));

router.post('/', validateBody(draftSchema), asyncHandler(async (request, response) => {
  const body = draftSchema.parse(request.body);
  const studentId = request.auth!.id;
  const program = await database.query('SELECT id FROM programs WHERE id = ?', [body.program_id]);
  if (!program.rowCount) {
    throw new AppError(404, 'Program not found.', 'PROGRAM_NOT_FOUND');
  }

  const result = await database.query(
    `INSERT INTO applications (
       student_id, program_id, status, personal_details_json, academic_details_json
     )
     VALUES (?, ?, 'draft', ?, ?)
     ON CONFLICT (student_id, program_id) DO UPDATE
       SET personal_details_json = EXCLUDED.personal_details_json,
           academic_details_json = EXCLUDED.academic_details_json,
           status = CASE
             WHEN applications.status = 'action_required' THEN 'action_required'
             ELSE 'draft'
           END,
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
       WHERE applications.status IN ('draft', 'action_required')
     RETURNING id, student_id, program_id, status, personal_details_json,
               academic_details_json, submitted_at, updated_at`,
    [studentId, body.program_id, JSON.stringify(body.personal_details), JSON.stringify(body.academic_details)]
  );
  if (!result.rowCount) {
    throw new AppError(
      409,
      'An application for this program already exists and can no longer be edited as a draft.',
      'APPLICATION_NOT_EDITABLE'
    );
  }
  response.status(200).json({ application: result.rows[0] });
}));

router.post(
  '/:id/documents',
  uploadDocument.single('file'),
  asyncHandler(async (request, response) => {
    if (!request.file) {
      throw new AppError(400, 'A document file is required in the "file" field.', 'FILE_REQUIRED');
    }

    let storedPath: string | undefined;
    let oldStoredPath: string | null = null;
    const temporaryPath = request.file.path;
    try {
      const applicationId = parsePositiveId(request.params.id, 'Application ID');
      const documentType = z.enum(requiredDocumentTypes).parse(request.body.doc_type);
      const detectedType = await fileTypeFromFile(temporaryPath);
      if (!detectedType) {
        throw new AppError(415, 'The uploaded file type could not be verified.', 'INVALID_FILE_CONTENT');
      }
      validateDocumentMime(documentType, request.file.mimetype, detectedType.mime);

      const client = await database.connect();
      try {
        await client.query('BEGIN IMMEDIATE');
        const applicationResult = await client.query(
          `SELECT id, status FROM applications
           WHERE id = ? AND student_id = ?`,
          [applicationId, request.auth!.id]
        );
        if (!applicationResult.rowCount) {
          throw new AppError(404, 'Application not found.', 'APPLICATION_NOT_FOUND');
        }

        const application = applicationResult.rows[0];
        if (!['draft', 'action_required'].includes(application.status)) {
          throw new AppError(409, 'Documents can only be uploaded to a draft or action-required application.', 'APPLICATION_NOT_EDITABLE');
        }

        const existingResult = await client.query(
          `SELECT id, file_path, verification_status
           FROM application_documents
           WHERE application_id = ? AND doc_type = ?`,
          [applicationId, documentType]
        );
        const existing = existingResult.rows[0];
        if (
          application.status === 'action_required' &&
          existing &&
          existing.verification_status !== 'rejected'
        ) {
          throw new AppError(
            409,
            'Only a missing or rejected document can be uploaded while action is required.',
            'DOCUMENT_NOT_REJECTED'
          );
        }

        storedPath = await storeUpload(temporaryPath, applicationId, documentType, detectedType.mime);
        const savedDocument = await client.query(
          `INSERT INTO application_documents (
             application_id, doc_type, file_path, verification_status, remarks, verified_by, verified_at
           )
           VALUES (?, ?, ?, 'pending', NULL, NULL, NULL)
           ON CONFLICT (application_id, doc_type) DO UPDATE
             SET file_path = EXCLUDED.file_path,
                 verification_status = 'pending',
                 remarks = NULL,
                 verified_by = NULL,
                 verified_at = NULL
           RETURNING id, application_id, doc_type, verification_status, remarks, verified_at`,
          [applicationId, documentType, storedPath]
        );
        oldStoredPath = existing?.file_path ?? null;
        await client.query('COMMIT');
        if (oldStoredPath?.startsWith('local:') || oldStoredPath?.startsWith('s3:')) {
          await deletePreviousDocument(oldStoredPath);
        }
        response.status(201).json({ document: savedDocument.rows[0] });
      } catch (error) {
        await rollbackTransaction(client);
        if (storedPath) {
          await deleteNewDocument(storedPath);
        }
        throw error;
      } finally {
        client.release();
      }
    } finally {
      await removeTemporaryUpload(temporaryPath);
    }
  })
);

router.post('/:id/submit', asyncHandler(async (request, response) => {
  const applicationId = parsePositiveId(request.params.id, 'Application ID');
  const client = await database.connect();
  try {
    await client.query('BEGIN IMMEDIATE');
    const applicationResult = await client.query(
      `SELECT * FROM applications
   WHERE id = ? AND student_id = ?`,
      [applicationId, request.auth!.id]
    );
    if (!applicationResult.rowCount) {
      throw new AppError(404, 'Application not found.', 'APPLICATION_NOT_FOUND');
    }
    const application = applicationResult.rows[0];
    if (!['draft', 'action_required'].includes(application.status)) {
      throw new AppError(409, 'This application cannot be submitted in its current status.', 'APPLICATION_NOT_SUBMITTABLE');
    }

    const personal = personalDetailsSchema.safeParse(application.personal_details_json);
    const academic = academicDetailsSchema.safeParse(application.academic_details_json);
    if (!personal.success || !academic.success) {
      throw new AppError(
        400,
        'Complete the required personal and academic details before submitting.',
        'APPLICATION_DETAILS_INCOMPLETE'
      );
    }

    const documentResult = await client.query<{
      doc_type: string;
      verification_status: string;
    }>(
      `SELECT doc_type, verification_status
       FROM application_documents
       WHERE application_id = ?`,
      [applicationId]
    );
    const documents = new Map<string, string>(
      documentResult.rows.map((document: { doc_type: string; verification_status: string }) =>
        [document.doc_type, document.verification_status])
    );
    const missing = requiredDocumentTypes.filter((type) => !documents.has(type));
    if (missing.length) {
      throw new AppError(
        400,
        `Upload all required documents before submitting: ${missing.join(', ')}.`,
        'DOCUMENTS_INCOMPLETE'
      );
    }
    const rejected = requiredDocumentTypes.filter((type) => documents.get(type) === 'rejected');
    if (rejected.length) {
      throw new AppError(
        400,
        `Replace rejected documents before submitting: ${rejected.join(', ')}.`,
        'DOCUMENTS_REJECTED'
      );
    }

    const result = await client.query(
      `UPDATE applications
       SET status = 'submitted',
           submitted_at = COALESCE(submitted_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
           updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
        WHERE id = ?
       RETURNING id, program_id, status, submitted_at, updated_at`,
      [applicationId]
    );
    await client.query('COMMIT');
    response.json({ application: result.rows[0] });
  } catch (error) {
    await rollbackTransaction(client);
    throw error;
  } finally {
    client.release();
  }
}));

router.get('/mine', asyncHandler(async (request, response) => {
  const result = await database.query(
    `SELECT a.id, a.program_id, p.name AS program_name, p.department,
            a.status, a.personal_details_json, a.academic_details_json,
            a.reviewer_notes, a.submitted_at, a.updated_at,
            COALESCE(
              json_group_array(
                json_object(
                  'id', d.id,
                  'doc_type', d.doc_type,
                  'verification_status', d.verification_status,
                  'remarks', d.remarks,
                  'verified_at', d.verified_at
                )
              ) FILTER (WHERE d.id IS NOT NULL),
              '[]'
            ) AS documents
     FROM applications a
     JOIN programs p ON p.id = a.program_id
     LEFT JOIN application_documents d ON d.application_id = a.id
     WHERE a.student_id = ?
     GROUP BY a.id, p.id
     ORDER BY a.updated_at DESC`,
    [request.auth!.id]
  );
  response.json({ applications: result.rows });
}));

router.get('/:id', asyncHandler(async (request, response) => {
  const applicationId = parsePositiveId(request.params.id, 'Application ID');
  const result = await database.query(
    `SELECT a.id, a.program_id, p.name AS program_name, p.department,
            a.status, a.personal_details_json, a.academic_details_json,
            a.reviewer_notes, a.submitted_at, a.updated_at,
            COALESCE(
              json_group_array(
                json_object(
                  'id', d.id,
                  'doc_type', d.doc_type,
                  'verification_status', d.verification_status,
                  'remarks', d.remarks,
                  'verified_at', d.verified_at
                )
              ) FILTER (WHERE d.id IS NOT NULL),
              '[]'
            ) AS documents
     FROM applications a
     JOIN programs p ON p.id = a.program_id
     LEFT JOIN application_documents d ON d.application_id = a.id
     WHERE a.id = ? AND a.student_id = ?
     GROUP BY a.id, p.id`,
    [applicationId, request.auth!.id]
  );
  if (!result.rowCount) {
    throw new AppError(404, 'Application not found.', 'APPLICATION_NOT_FOUND');
  }
  response.json({ application: result.rows[0] });
}));

async function deleteNewDocument(storagePath: string): Promise<void> {
  try {
    await deleteStoredUpload(storagePath);
  } catch (error) {
    console.error('Failed to clean up newly uploaded document:', error);
  }
}

async function deletePreviousDocument(storagePath: string): Promise<void> {
  try {
    await deleteStoredUpload(storagePath);
  } catch (error) {
    console.error('Failed to remove replaced document:', error);
  }
}

export default router;
