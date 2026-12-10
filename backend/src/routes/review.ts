import { Router } from 'express';
import { z } from 'zod';
import { database } from '../config/database.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { validateBody } from '../middleware/validation.js';
import { AppError } from '../utils/app-error.js';
import { asyncHandler } from '../utils/async-handler.js';
import { rollbackTransaction } from '../utils/database.js';
import {
  applicationStatuses,
  parsePositiveId,
  requiredDocumentTypes
} from '../utils/validation.js';

const router = Router();

const documentReviewSchema = z.object({
  status: z.enum(['verified', 'rejected']),
  remarks: z.string().trim().max(2000).optional()
}).superRefine((body, context) => {
  if (body.status === 'rejected' && !body.remarks) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['remarks'],
      message: 'A remark is required when rejecting a document.'
    });
  }
});

const decisionSchema = z.object({
  decision: z.enum(['approved', 'waitlisted', 'rejected']),
  reviewer_notes: z.string().trim().max(4000).optional()
});

const filterSchema = z.object({
  status: z.enum(applicationStatuses).optional(),
  program_id: z.string().regex(/^[1-9]\d*$/).optional()
});

router.use(authenticate, requireRoles('reviewer', 'admin'));

router.get('/applications', asyncHandler(async (request, response) => {
  const filters = filterSchema.parse(request.query);
  const values: (string | number | bigint | null | Uint8Array)[] = [];
  const conditions = ["a.status <> 'draft'"];
  if (filters.status) {
    values.push(filters.status);
    conditions.push('a.status = ?');
  }
  if (filters.program_id) {
    values.push(parsePositiveId(filters.program_id, 'Program ID'));
    conditions.push('a.program_id = ?');
  }

  const result = await database.query(
    `SELECT a.id, a.student_id, u.name AS student_name, u.email AS student_email,
            a.program_id, p.name AS program_name, p.department,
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
     JOIN users u ON u.id = a.student_id
     JOIN programs p ON p.id = a.program_id
     LEFT JOIN application_documents d ON d.application_id = a.id
     WHERE ${conditions.join(' AND ')}
     GROUP BY a.id, u.id, p.id
     ORDER BY (a.submitted_at IS NULL), a.submitted_at ASC, a.id`,
    values
  );
  response.json({ applications: result.rows });
}));

router.patch(
  '/documents/:documentId',
  validateBody(documentReviewSchema),
  asyncHandler(async (request, response) => {
    const documentId = parsePositiveId(request.params.documentId, 'Document ID');
    const body = documentReviewSchema.parse(request.body);
    const client = await database.connect();
    try {
      await client.query('BEGIN IMMEDIATE');
      const documentLink = await client.query(
        'SELECT application_id FROM application_documents WHERE id = ?',
        [documentId]
      );
      if (!documentLink.rowCount) {
        throw new AppError(404, 'Document not found.', 'DOCUMENT_NOT_FOUND');
      }
      const applicationResult = await client.query(
        'SELECT id, status AS application_status FROM applications WHERE id = ?',
        [documentLink.rows[0].application_id]
      );
      const documentResult = await client.query<{
        id: number;
        application_id: number;
      }>(
        `SELECT id, application_id
         FROM application_documents
        WHERE id = ? AND application_id = ?`,
        [documentId, documentLink.rows[0].application_id]
      );
      if (!applicationResult.rowCount || !documentResult.rowCount) {
        throw new AppError(404, 'Document not found.', 'DOCUMENT_NOT_FOUND');
      }
      const document = {
        id: documentResult.rows[0].id,
        application_id: documentResult.rows[0].application_id,
        application_status: applicationResult.rows[0].application_status
      };
      if (['approved', 'rejected', 'waitlisted'].includes(document.application_status)) {
        throw new AppError(409, 'Documents on a finalized application cannot be changed.', 'APPLICATION_FINALIZED');
      }

      const updatedDocument = await client.query(
        `UPDATE application_documents
         SET verification_status = ?, remarks = ?, verified_by = ?,
             verified_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?
         RETURNING id, application_id, doc_type, verification_status, remarks, verified_by, verified_at`,
        [body.status, body.remarks ?? null, request.auth!.id, documentId]
      );
      if (body.status === 'rejected') {
        await client.query(
          `UPDATE applications
           SET status = 'action_required',
               reviewer_notes = COALESCE(?, reviewer_notes),
               updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
           WHERE id = ?`,
          [body.remarks ?? null, document.application_id]
        );
      } else if (document.application_status === 'submitted') {
        await client.query(
          `UPDATE applications
           SET status = 'under_review', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
           WHERE id = ? AND status = 'submitted'`,
          [document.application_id]
        );
      }
      await client.query('COMMIT');
      response.json({ document: updatedDocument.rows[0] });
    } catch (error) {
      await rollbackTransaction(client);
      throw error;
    } finally {
      client.release();
    }
  })
);

router.post(
  '/applications/:id/decision',
  validateBody(decisionSchema),
  asyncHandler(async (request, response) => {
    const applicationId = parsePositiveId(request.params.id, 'Application ID');
    const body = decisionSchema.parse(request.body);
    const client = await database.connect();
    try {
      await client.query('BEGIN IMMEDIATE');
      const applicationResult = await client.query(
        `SELECT id, program_id, status
         FROM applications
         WHERE id = ?`,
        [applicationId]
      );
      if (!applicationResult.rowCount) {
        throw new AppError(404, 'Application not found.', 'APPLICATION_NOT_FOUND');
      }
      const application = applicationResult.rows[0];
      if (!['submitted', 'under_review'].includes(application.status)) {
        throw new AppError(
          409,
          'Only submitted or under-review applications can receive a final decision.',
          'APPLICATION_NOT_REVIEWABLE'
        );
      }

      let finalStatus: 'approved' | 'rejected' | 'waitlisted' = body.decision;
      if (body.decision === 'approved' || body.decision === 'waitlisted') {
        const documentResult = await client.query<{
          doc_type: string;
          verification_status: string;
        }>(
          `SELECT doc_type, verification_status
           FROM application_documents
           WHERE application_id = ?`,
          [applicationId]
        );
        const verifiedDocuments = new Set(
          documentResult.rows
            .filter((document: { verification_status: string }) => document.verification_status === 'verified')
            .map((document: { doc_type: string }) => document.doc_type)
        );
        const unverified = requiredDocumentTypes.filter((type) => !verifiedDocuments.has(type));
        if (unverified.length) {
          throw new AppError(
            409,
            `Verify all required documents before making an admission decision: ${unverified.join(', ')}.`,
            'DOCUMENTS_NOT_VERIFIED'
          );
        }
      }

      if (body.decision === 'approved') {
        const programResult = await client.query(
          'SELECT available_seats FROM programs WHERE id = ?',
          [application.program_id]
        );
        if (!programResult.rowCount) {
          throw new AppError(404, 'The application program no longer exists.', 'PROGRAM_NOT_FOUND');
        }
        if (programResult.rows[0].available_seats > 0) {
          await client.query(
            'UPDATE programs SET available_seats = available_seats - 1 WHERE id = ?',
            [application.program_id]
          );
        } else {
          finalStatus = 'waitlisted';
        }
      }

      const result = await client.query(
        `UPDATE applications
         SET status = ?,
             reviewer_notes = COALESCE(?, reviewer_notes),
             updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
         WHERE id = ?
         RETURNING id, program_id, status, reviewer_notes, updated_at`,
        [finalStatus, body.reviewer_notes ?? null, applicationId]
      );
      await client.query('COMMIT');
      response.json({ application: result.rows[0] });
    } catch (error) {
      await rollbackTransaction(client);
      throw error;
    } finally {
      client.release();
    }
  })
);

export default router;
