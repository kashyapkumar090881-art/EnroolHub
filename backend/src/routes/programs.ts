import { Router } from 'express';
import { z } from 'zod';
import { database } from '../config/database.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { validateBody } from '../middleware/validation.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../utils/app-error.js';
import { rollbackTransaction } from '../utils/database.js';
import { parsePositiveId } from '../utils/validation.js';

const router = Router();

const programFieldsSchema = z.object({
  name: z.string().trim().min(2).max(160),
  department: z.string().trim().min(2).max(160),
  total_seats: z.number().int().min(0).max(2147483647),
  available_seats: z.number().int().min(0).max(2147483647).optional(),
  min_percentage: z.number().min(0).max(100)
});

const createProgramSchema = programFieldsSchema.superRefine((program, context) => {
  if (program.available_seats !== undefined && program.available_seats > program.total_seats) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['available_seats'],
      message: 'Available seats cannot exceed total seats.'
    });
  }
});

const updateProgramSchema = programFieldsSchema.partial()
  .superRefine((program, context) => {
    if (
      program.available_seats !== undefined &&
      program.total_seats !== undefined &&
      program.available_seats > program.total_seats
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['available_seats'],
        message: 'Available seats cannot exceed total seats.'
      });
    }
  })
  .refine((program) => Object.keys(program).length > 0, 'Provide at least one field to update.');

router.get('/', asyncHandler(async (_request, response) => {
  const result = await database.query(
    `SELECT id, name, department, total_seats, available_seats, min_percentage
     FROM programs
     ORDER BY department, name`
  );
  response.json({ programs: result.rows });
}));

router.post(
  '/',
  authenticate,
  requireRoles('admin'),
  validateBody(createProgramSchema),
  asyncHandler(async (request, response) => {
    const body = createProgramSchema.parse(request.body);
    const result = await database.query(
      `INSERT INTO programs (name, department, total_seats, available_seats, min_percentage)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, department, total_seats, available_seats, min_percentage`,
      [body.name, body.department, body.total_seats, body.available_seats ?? body.total_seats, body.min_percentage]
    );
    response.status(201).json({ program: result.rows[0] });
  })
);

router.patch(
  '/:id',
  authenticate,
  requireRoles('admin'),
  validateBody(updateProgramSchema),
  asyncHandler(async (request, response) => {
    const id = parsePositiveId(request.params.id, 'Program ID');
    const body = updateProgramSchema.parse(request.body);
    const client = await database.connect();
    try {
      await client.query('BEGIN');
      const currentResult = await client.query(
        'SELECT * FROM programs WHERE id = $1 FOR UPDATE',
        [id]
      );
      if (!currentResult.rowCount) {
        throw new AppError(404, 'Program not found.', 'PROGRAM_NOT_FOUND');
      }
      const current = currentResult.rows[0];
      const totalSeats = body.total_seats ?? current.total_seats;
      const occupiedSeats = current.total_seats - current.available_seats;
      const availableSeats = body.available_seats ?? totalSeats - occupiedSeats;
      if (availableSeats < 0 || availableSeats > totalSeats) {
        throw new AppError(
          409,
          'Total seats cannot be reduced below the number of already occupied seats.',
          'SEAT_CAPACITY_CONFLICT'
        );
      }

      const result = await client.query(
        `UPDATE programs
         SET name = $1, department = $2, total_seats = $3,
             available_seats = $4, min_percentage = $5
         WHERE id = $6
         RETURNING id, name, department, total_seats, available_seats, min_percentage`,
        [
          body.name ?? current.name,
          body.department ?? current.department,
          totalSeats,
          availableSeats,
          body.min_percentage ?? current.min_percentage,
          id
        ]
      );
      await client.query('COMMIT');
      response.json({ program: result.rows[0] });
    } catch (error) {
      await rollbackTransaction(client);
      throw error;
    } finally {
      client.release();
    }
  })
);

export default router;
