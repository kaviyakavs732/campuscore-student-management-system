import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { asc, eq, or, sql } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { students, users } from '../../db/schema.ts';
import type { LoginInput, RegisterInput } from '../validation.ts';
import { ConflictError, DatabaseQueryError, isPgUniqueViolation, NotFoundError, UnauthorizedError } from './errors.ts';

const BCRYPT_ROUNDS = 12;

export async function registerStudentAccount(input: RegisterInput) {
  try {
    const existingStudentOrUser = await db
      .select({
        userEmail: users.email,
      })
      .from(users)
      .where(eq(users.email, input.email))
      .limit(1);

    if (existingStudentOrUser[0]) {
      throw new ConflictError('An account with this email address already exists.');
    }

    const existingStudent = await db
      .select({
        email: students.email,
        registerNumber: students.registerNumber,
      })
      .from(students)
      .where(or(eq(students.email, input.email), eq(students.registerNumber, input.registerNumber)))
      .limit(1);

    if (existingStudent[0]) {
      if (existingStudent[0].registerNumber === input.registerNumber) {
        throw new ConflictError('A student with this register number already exists.');
      }
      throw new ConflictError('A student with this email address already exists.');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const localUid = `local_${crypto.randomUUID()}`;

    return await db.transaction(async (tx) => {
      const countRows = await tx.select({ count: sql<number>`count(*)::int` }).from(users);
      const isFirstUser = (countRows[0]?.count ?? 0) === 0;
      const role = isFirstUser ? 'admin' : 'student';

      const [createdUser] = await tx
        .insert(users)
        .values({
          uid: localUid,
          name: input.name,
          email: input.email,
          passwordHash,
          role,
        })
        .returning({
          id: users.id,
          uid: users.uid,
          name: users.name,
          email: users.email,
          role: users.role,
          createdAt: users.createdAt,
        });

      const [createdStudent] = await tx
        .insert(students)
        .values({
          userId: createdUser.id,
          registerNumber: input.registerNumber,
          name: input.name,
          email: input.email,
          department: input.department,
          year: input.year,
          phone: input.phone,
        })
        .returning();

      return {
        user: createdUser,
        student: createdStudent,
      };
    });
  } catch (error) {
    if (error instanceof ConflictError) {
      throw error;
    }
    const { isUnique, detail } = isPgUniqueViolation(error);
    if (isUnique) {
      if (detail?.includes('register_number')) {
        throw new ConflictError('A student with this register number already exists.', { cause: error });
      }
      throw new ConflictError('An account or student with this email already exists.', { cause: error });
    }
    console.error('Database registration failed:', error);
    throw new DatabaseQueryError('Unable to complete registration right now.', { cause: error });
  }
}

export async function authenticateWithPassword(input: LoginInput) {
  try {
    const rows = await db.select().from(users).where(eq(users.email, input.email)).limit(1);
    const userRow = rows[0];

    if (!userRow || !userRow.passwordHash) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    const isMatch = await bcrypt.compare(input.password, userRow.passwordHash);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid email or password.');
    }

    return {
      id: userRow.id,
      uid: userRow.uid,
      name: userRow.name,
      email: userRow.email,
      role: userRow.role as 'admin' | 'staff' | 'student',
      createdAt: userRow.createdAt,
    };
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      throw error;
    }
    console.error('Database login query failed:', error);
    throw new DatabaseQueryError('Unable to verify credentials right now.', { cause: error });
  }
}

export async function getUserProfileWithStudent(userId: number) {
  try {
    const [userRow] = await db
      .select({
        id: users.id,
        uid: users.uid,
        name: users.name,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!userRow) {
      throw new NotFoundError('Account not found.');
    }

    const [studentRow] = await db
      .select()
      .from(students)
      .where(eq(students.userId, userId))
      .limit(1);

    return {
      user: userRow,
      student: studentRow ?? null,
    };
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw error;
    }
    console.error('Failed to fetch user profile:', error);
    throw new DatabaseQueryError('Unable to load user profile.', { cause: error });
  }
}

export async function listAllUsers() {
  try {
    return await db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(asc(users.id));
  } catch (error) {
    console.error('Failed to list users:', error);
    throw new DatabaseQueryError('Unable to load user accounts.', { cause: error });
  }
}

export async function updateUserRole(targetUserId: number, role: 'admin' | 'staff' | 'student') {
  try {
    const updated = await db
      .update(users)
      .set({ role })
      .where(eq(users.id, targetUserId))
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        createdAt: users.createdAt,
      });

    if (!updated[0]) {
      throw new NotFoundError('User account not found.');
    }
    return updated[0];
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw error;
    }
    console.error('Failed to update user role:', error);
    throw new DatabaseQueryError('Unable to update user role.', { cause: error });
  }
}
