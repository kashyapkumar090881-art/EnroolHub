import { Router } from 'express';
import { database } from '../config/database.js';
import { authenticate, requireRoles } from '../middleware/auth.js';
import { asyncHandler } from '../utils/async-handler.js';
import { applicationStatuses } from '../utils/validation.js';

const router = Router();

router.get(
  '/summary',
  authenticate,
  requireRoles('reviewer', 'admin'),
  asyncHandler(async (_request, response) => {
    const [totalResult, statusResult, programsResult] = await Promise.all([
      database.query('SELECT COUNT(*)::INTEGER AS total FROM applications'),
      database.query(
        `SELECT status, COUNT(*)::INTEGER AS count
         FROM applications
         GROUP BY status
         ORDER BY status`
      ),
      database.query<{
        total_seats: number;
        available_seats: number;
      }>(
        `SELECT p.id, p.name, p.department, p.total_seats, p.available_seats,
                (p.total_seats - p.available_seats) AS occupied_seats,
                COUNT(a.id) FILTER (WHERE a.status = 'approved')::INTEGER AS approved_applications
         FROM programs p
         LEFT JOIN applications a ON a.program_id = p.id
         GROUP BY p.id
         ORDER BY p.department, p.name`
      )
    ]);

    const countsByStatus: Record<string, number> = Object.fromEntries(
      applicationStatuses.map((status) => [status, 0])
    );
    for (const row of statusResult.rows as { status: string; count: number }[]) {
      countsByStatus[row.status] = row.count;
    }

    response.json({
      total_applications: totalResult.rows[0].total,
      counts_by_status: countsByStatus,
      seat_occupancy: programsResult.rows.map((program: {
        total_seats: number;
        available_seats: number;
      }) => ({
        ...program,
        occupancy_percentage: program.total_seats === 0
          ? 0
          : Math.round(((program.total_seats - program.available_seats) / program.total_seats) * 10000) / 100
      }))
    });
  })
);

export default router;
