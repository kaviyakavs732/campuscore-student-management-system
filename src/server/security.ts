import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { rateLimit } from 'express-rate-limit';

export const AUTH_COOKIE_NAME = 'campuscore_session';

declare global {
  var _jwtSigningSecret: string | undefined;
}

function getJwtSecret(): string {
  const configured = process.env['JWT_SECRET']?.trim();
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (!global._jwtSigningSecret) {
    global._jwtSigningSecret = crypto.randomBytes(32).toString('hex');
  }
  return global._jwtSigningSecret;
}

export interface SessionJwtPayload {
  userId: number;
  uid: string;
  email: string;
  role: string;
  name: string;
}

export function signAuthToken(payload: SessionJwtPayload): string {
  return jwt.sign(payload, getJwtSecret(), {
    expiresIn: '24h',
    issuer: 'campuscore',
    audience: 'campuscore-users',
  });
}

export function verifyAuthToken(token: string): SessionJwtPayload {
  const decoded = jwt.verify(token, getJwtSecret(), {
    issuer: 'campuscore',
    audience: 'campuscore-users',
  });
  if (typeof decoded === 'string') {
    throw new Error('Invalid token payload');
  }
  return decoded as unknown as SessionJwtPayload;
}

export function setAuthCookie(res: Response, token: string): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    maxAge: 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    path: '/',
  });
}

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Too many authentication attempts. Please wait 15 minutes and try again.',
  },
});

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Rate limit exceeded. Please slow down your requests.',
  },
});

export function csrfProtect(req: Request, res: Response, next: NextFunction): void {
  const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);
  if (safeMethods.has(req.method)) {
    next();
    return;
  }

  // Bearer-authenticated API calls are immune to CSRF
  if (req.headers.authorization?.startsWith('Bearer ')) {
    next();
    return;
  }

  // Require either same-origin header or explicit X-Requested-With custom header
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith === 'XMLHttpRequest') {
    next();
    return;
  }

  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // Invalid Origin header
    }
  }

  res.status(403).json({ error: 'CSRF validation failed.' });
}
