import { Request, Response, NextFunction, RequestHandler } from 'express';
import { createAppError } from './errorHandler';

const CSRF_COOKIE = '_csrf';
const CSRF_HEADER = 'x-csrf-token';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Lightweight cookie parser for the single CSRF cookie we issue.
 * Avoids pulling in cookie-parser just for one cookie.
 */
const parseCookie = (req: Request, name: string): string | undefined => {
  const header = req.headers.cookie;
  if (!header) {
    return undefined;
  }
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) {
      continue;
    }
    const key = part.slice(0, idx).trim();
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return undefined;
};

/**
 * CSRF protection for state-changing requests.
 * - Safe methods (GET/HEAD/OPTIONS) always pass.
 * - Requests authenticated with a JWT Bearer token are inherently CSRF-safe
 *   and skip the check.
 * - Cookie-authenticated mutations must echo the `_csrf` cookie value in the
 *   `X-CSRF-Token` header, otherwise 403 CSRF_INVALID.
 */
export const csrfProtection: RequestHandler = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }
  if (req.headers.authorization) {
    next();
    return;
  }
  const headerToken = req.headers[CSRF_HEADER];
  const cookieToken = parseCookie(req, CSRF_COOKIE);
  if (
    typeof headerToken === 'string' &&
    cookieToken &&
    headerToken === cookieToken
  ) {
    next();
    return;
  }
  next(
    createAppError(403, 'CSRF_INVALID', 'Invalid or missing CSRF token')
  );
};
