import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { database } from '../config/database.js';
import { authenticate, createAccessToken } from '../middleware/auth.js';
import { validateBody } from '../middleware/validation.js';
import { asyncHandler } from '../utils/async-handler.js';
import { AppError } from '../utils/app-error.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(128)
});

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128)
});

router.post('/register', validateBody(registerSchema), asyncHandler(async (request, response) => {
  const { name, email, password } = registerSchema.parse(request.body);
  const passwordHash = await bcrypt.hash(password, 12);
  const result = await database.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'student')
     RETURNING id, name, email, role, created_at`,
    [name, email.toLowerCase(), passwordHash]
  );
  const user = result.rows[0];
  response.status(201).json({
    user,
    access_token: createAccessToken(String(user.id), user.role)
  });
}));

router.post('/login', validateBody(loginSchema), asyncHandler(async (request, response) => {
  const { email, password } = loginSchema.parse(request.body);
  const result = await database.query(
    `SELECT id, name, email, password_hash, role, created_at
     FROM users WHERE LOWER(email) = LOWER($1)`,
    [email]
  );
  const user = result.rows[0];
  const passwordMatches = user ? await bcrypt.compare(password, user.password_hash) : false;
  if (!passwordMatches) {
    throw new AppError(401, 'Email or password is incorrect.', 'INVALID_CREDENTIALS');
  }

  response.json({
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      created_at: user.created_at
    },
    access_token: createAccessToken(String(user.id), user.role)
  });
}));

router.get('/me', authenticate, asyncHandler(async (request, response) => {
  const result = await database.query(
    `SELECT id, name, email, role, created_at
     FROM users WHERE id = $1`,
    [request.auth!.id]
  );
  if (!result.rowCount) {
    throw new AppError(401, 'The authenticated account no longer exists.', 'UNAUTHENTICATED');
  }
  response.json({ user: result.rows[0] });
}));

export default router;
