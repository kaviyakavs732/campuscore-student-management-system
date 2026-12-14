import type { Request, Response, NextFunction } from 'express';
import { eq, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { users } from '../../db/schema.ts';
import { adminAuth } from '../../lib/firebase-admin.ts';
import { AUTH_COOKIE_NAME, verifyAuthToken } from '../security.ts';

export interface AuthenticatedUser {
  id: number;
  uid: string;
  name: string;
  email: string;
  role: 'admin' | 'staff' | 'student';
}

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

const INITIAL_ADMIN_EMAIL = 'kaviyakaviya56042@gmail.com';

async function syncFirebaseUser(uid: string, email: string, displayName?: string): Promise<AuthenticatedUser> {
  const normalizedEmail = email.toLowerCase();
  const safeName = (displayName || normalizedEmail.split('@')[0] || 'Campus User').trim();

  // Check if user already exists by uid or email
  const existingByUid = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  if (existingByUid[0]) {
    const row = existingByUid[0];
    return {
      id: row.id,
      uid: row.uid,
      name: row.name,
      email: row.email,
      role: (row.role as AuthenticatedUser['role']) || 'student',
    };
  }

  const existingByEmail = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
  if (existingByEmail[0]) {
    const updated = await db
      .update(users)
      .set({ uid })
      .where(eq(users.id, existingByEmail[0].id))
      .returning();
    const row = updated[0];
    return {
      id: row.id,
      uid: row.uid,
      name: row.name,
      email: row.email,
      role: (row.role as AuthenticatedUser['role']) || 'student',
    };
  }

  const countRows = await db.select({ count: sql<number>`count(*)::int` }).from(users);
  const isFirstUser = (countRows[0]?.count ?? 0) === 0;
  const role: AuthenticatedUser['role'] =
    isFirstUser || normalizedEmail === INITIAL_ADMIN_EMAIL ? 'admin' : 'student';

  const inserted = await db
    .insert(users)
    .values({
      uid,
      name: safeName,
      email: normalizedEmail,
      role,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email: normalizedEmail },
    })
    .returning();

  const row = inserted[0];
  return {
    id: row.id,
    uid: row.uid,
    name: row.name,
    email: row.email,
    role: (row.role as AuthenticatedUser['role']) || 'student',
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      res.status(401).json({ error: 'Unauthorized: Empty token' });
      return;
    }

    try {
      const decoded = await adminAuth.verifyIdToken(token);
      if (!decoded.email) {
        res.status(401).json({ error: 'Unauthorized: Token missing email claim' });
        return;
      }
      req.authUser = await syncFirebaseUser(decoded.uid, decoded.email, decoded.name);
      next();
      return;
    } catch (error) {
      console.error('Error verifying Firebase ID token:', error);
      res.status(401).json({ error: 'Unauthorized: Invalid token' });
      return;
    }
  }

  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME] as string | undefined;
  if (!cookieToken) {
    res.status(401).json({ error: 'Unauthorized: Authentication required' });
    return;
  }

  try {
    const payload = verifyAuthToken(cookieToken);
    const rows = await db.select().from(users).where(eq(users.id, payload.userId)).limit(1);
    const userRow = rows[0];
    if (!userRow) {
      res.status(401).json({ error: 'Unauthorized: Account no longer exists' });
      return;
    }
    req.authUser = {
      id: userRow.id,
      uid: userRow.uid,
      name: userRow.name,
      email: userRow.email,
      role: (userRow.role as AuthenticatedUser['role']) || 'student',
    };
    next();
  } catch (error) {
    console.error('Error verifying session cookie:', error);
    res.status(401).json({ error: 'Unauthorized: Session expired or invalid' });
  }
};

export const requireRole = (...allowedRoles: Array<'admin' | 'staff' | 'student'>) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!allowedRoles.includes(req.authUser.role)) {
      res.status(403).json({
        error: `Forbidden: Requires ${allowedRoles.join(' or ')} privileges.`,
      });
      return;
    }
    next();
  };
};
