import type { RequestHandler } from 'express';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from '../utils/app-error.js';
import type { UserRole } from '../types/user.js';

const roles: UserRole[] = ['student', 'reviewer', 'admin'];

export const authenticate: RequestHandler = (request, _response, next) => {
  const authorization = request.header('authorization');
  if (!authorization?.startsWith('Bearer ')) {
    return next(new AppError(401, 'Authentication is required.', 'UNAUTHENTICATED'));
  }

  try {
    const token = authorization.slice('Bearer '.length);
    const payload = jwt.verify(token, env.JWT_SECRET, {
      issuer: 'admission-management-api',
      audience: 'admission-management-client'
    });
    if (
      typeof payload === 'string' ||
      typeof payload.sub !== 'string' ||
      typeof payload.role !== 'string' ||
      !roles.includes(payload.role as UserRole)
    ) {
      return next(new AppError(401, 'Invalid authentication token.', 'INVALID_TOKEN'));
    }

    request.auth = { id: payload.sub, role: payload.role as UserRole };
    return next();
  } catch {
    return next(new AppError(401, 'Invalid or expired authentication token.', 'INVALID_TOKEN'));
  }
};

export const requireRoles = (...allowedRoles: UserRole[]): RequestHandler =>
  (request, _response, next) => {
    if (!request.auth) {
      return next(new AppError(401, 'Authentication is required.', 'UNAUTHENTICATED'));
    }
    if (!allowedRoles.includes(request.auth.role)) {
      return next(new AppError(403, 'You do not have permission to perform this action.', 'FORBIDDEN'));
    }
    return next();
  };

export const createAccessToken = (id: string, role: UserRole): string =>
  jwt.sign({ role } satisfies JwtPayload, env.JWT_SECRET, {
    subject: id,
    expiresIn: '8h',
    issuer: 'admission-management-api',
    audience: 'admission-management-client'
  });
