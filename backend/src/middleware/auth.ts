import { Request, Response, NextFunction, RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { jwtConfig } from '../config/jwt';
import { User } from '../models/User';
import { createAppError } from './errorHandler';

export type UserRole = 'student' | 'admin' | 'teacher';

export interface AuthUser {
  id: string;
  username: string;
  role: UserRole;
}

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser;
  }
}

interface AccessTokenPayload {
  sub: string;
  username: string;
  role: UserRole;
  iat: number;
  exp: number;
}

/**
 * Verifies the JWT bearer token, loads the user from the database,
 * and attaches `req.user`. Rejects with 401 when the header is missing,
 * the token is invalid/expired, or the account is no longer active.
 */
export const authenticate: RequestHandler = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw createAppError(
        401,
        'AUTH_REQUIRED',
        'Missing or invalid authorization header'
      );
    }

    const token = header.slice('Bearer '.length);
    let payload: AccessTokenPayload;
    try {
      payload = jwt.verify(
        token,
        jwtConfig.accessSecret
      ) as AccessTokenPayload;
    } catch {
      throw createAppError(401, 'TOKEN_INVALID', 'Invalid or expired token');
    }

    const user = await User.findByPk(payload.sub);
    if (!user) {
      throw createAppError(401, 'USER_NOT_FOUND', 'User no longer exists');
    }
    if (!user.isActive) {
      throw createAppError(401, 'USER_INACTIVE', 'User no longer active');
    }

    req.user = { id: user.id, username: user.username, role: user.role };
    next();
  } catch (err) {
    next(err);
  }
};

/**
 * Guard factory: allows the request through only when the authenticated
 * user's role is included in `roles`. Rejects with 403 otherwise.
 */
export const requireRole = (...roles: UserRole[]): RequestHandler => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = req.user;
    if (!user) {
      next(createAppError(401, 'AUTH_REQUIRED', 'Authentication required'));
      return;
    }
    if (!roles.includes(user.role)) {
      next(createAppError(403, 'FORBIDDEN', 'Insufficient permissions'));
      return;
    }
    next();
  };
};
