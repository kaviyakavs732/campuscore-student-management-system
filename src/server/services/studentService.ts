import { and, desc, eq, ilike, notInArray, or, sql, type SQL } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { students } from '../../db/schema.ts';
import type { StudentCreateInput, StudentQueryInput, StudentUpdateInput } from '../validation.ts';
import { ConflictError, DatabaseQueryError, isPgUniqueViolation, NotFoundError } from './errors.ts';

export async function getStudentStats() {
  try {
    const [row] = await db
      .select({
        total: sql<number>`count(*)::int`,
        itCount: sql<number>`count(*) filter (where upper(${students.department}) = 'IT')::int`,
        cseCount: sql<number>`count(*) filter (where upper(${students.department}) = 'CSE')::int`,
        eceCount: sql<number>`count(*) filter (where upper(${students.department}) = 'ECE')::int`,
        otherCount: sql<number>`count(*) filter (where upper(${students.department}) not in ('IT', 'CSE', 'ECE'))::int`,
      })
      .from(students);

    return (
      row ?? {
        total: 0,
        itCount: 0,
        cseCount: 0,
        eceCount: 0,
        otherCount: 0,
      }
    );
  } catch (error) {
    console.error('Failed to compute student stats:', error);
    throw new DatabaseQueryError('Unable to load department statistics.', { cause: error });
  }
}

export async function listStudents(query: StudentQueryInput) {
  try {
    const conditions: SQL[] = [];

    if (query.search) {
      const pattern = `%${query.search}%`;
      const searchCond = or(
        ilike(students.name, pattern),
        ilike(students.registerNumber, pattern),
        ilike(students.email, pattern),
        ilike(students.department, pattern),
        ilike(students.phone, pattern),
      );
      if (searchCond) {
        conditions.push(searchCond);
      }
    }

    if (query.department) {
      if (query.department === 'OTHER') {
        conditions.push(notInArray(sql`upper(${students.department})`, ['IT', 'CSE', 'ECE']));
      } else {
        conditions.push(eq(sql`upper(${students.department})`, query.department));
      }
    }

    if (query.year !== '') {
      conditions.push(eq(students.year, query.year));
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
    const offset = (query.page - 1) * query.limit;

    const [countResult, rows] = await Promise.all([
      db
        .select({ total: sql<number>`count(*)::int` })
        .from(students)
        .where(whereClause),
      db
        .select()
        .from(students)
        .where(whereClause)
        .orderBy(desc(students.createdAt), desc(students.id))
        .limit(query.limit)
        .offset(offset),
    ]);

    const total = countResult[0]?.total ?? 0;
    const totalPages = Math.max(1, Math.ceil(total / query.limit));

    return {
      data: rows,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
      },
    };
  } catch (error) {
    console.error('Failed to query students:', error);
    throw new DatabaseQueryError('Unable to retrieve student records.', { cause: error });
  }
}

export async function getStudentById(id: number) {
  try {
    const [row] = await db.select().from(students).where(eq(students.id, id)).limit(1);
    if (!row) {
      throw new NotFoundError('Student record not found.');
    }
    return row;
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw error;
    }
    console.error('Failed to fetch student by id:', error);
    throw new DatabaseQueryError('Unable to retrieve student record.', { cause: error });
  }
}

export async function createStudent(input: StudentCreateInput, userId?: number | null) {
  try {
    const existing = await db
      .select({
        email: students.email,
        registerNumber: students.registerNumber,
      })
      .from(students)
      .where(or(eq(students.email, input.email), eq(students.registerNumber, input.registerNumber)))
      .limit(1);

    if (existing[0]) {
      if (existing[0].registerNumber === input.registerNumber) {
        throw new ConflictError('A student with this register number already exists.');
      }
      throw new ConflictError('A student with this email address already exists.');
    }

    const [created] = await db
      .insert(students)
      .values({
        userId: userId ?? null,
        registerNumber: input.registerNumber,
        name: input.name,
        email: input.email,
        department: input.department,
        year: input.year,
        phone: input.phone,
      })
      .returning();

    return created;
  } catch (error) {
    if (error instanceof ConflictError) {
      throw error;
    }
    const { isUnique, detail } = isPgUniqueViolation(error);
    if (isUnique) {
      if (detail?.includes('register_number')) {
        throw new ConflictError('A student with this register number already exists.', { cause: error });
      }
      throw new ConflictError('A student with this email address already exists.', { cause: error });
    }
    console.error('Failed to create student:', error);
    throw new DatabaseQueryError('Unable to create student record.', { cause: error });
  }
}

export async function updateStudent(id: number, input: StudentUpdateInput) {
  try {
    const existing = await db.select().from(students).where(eq(students.id, id)).limit(1);
    if (!existing[0]) {
      throw new NotFoundError('Student record not found.');
    }

    const duplicate = await db
      .select({
        id: students.id,
        email: students.email,
        registerNumber: students.registerNumber,
      })
      .from(students)
      .where(or(eq(students.email, input.email), eq(students.registerNumber, input.registerNumber)));

    const conflict = duplicate.find((item) => item.id !== id);
    if (conflict) {
      if (conflict.registerNumber === input.registerNumber) {
        throw new ConflictError('Another student is already using this register number.');
      }
      throw new ConflictError('Another student is already using this email address.');
    }

    const [updated] = await db
      .update(students)
      .set({
        registerNumber: input.registerNumber,
        name: input.name,
        email: input.email,
        department: input.department,
        year: input.year,
        phone: input.phone,
        updatedAt: new Date(),
      })
      .where(eq(students.id, id))
      .returning();

    return updated;
  } catch (error) {
    if (error instanceof NotFoundError || error instanceof ConflictError) {
      throw error;
    }
    const { isUnique, detail } = isPgUniqueViolation(error);
    if (isUnique) {
      if (detail?.includes('register_number')) {
        throw new ConflictError('Another student is already using this register number.', { cause: error });
      }
      throw new ConflictError('Another student is already using this email address.', { cause: error });
    }
    console.error('Failed to update student:', error);
    throw new DatabaseQueryError('Unable to update student record.', { cause: error });
  }
}

export async function deleteStudent(id: number) {
  try {
    const deleted = await db.delete(students).where(eq(students.id, id)).returning({ id: students.id });
    if (!deleted[0]) {
      throw new NotFoundError('Student record not found.');
    }
    return deleted[0];
  } catch (error) {
    if (error instanceof NotFoundError) {
      throw error;
    }
    console.error('Failed to delete student:', error);
    throw new DatabaseQueryError('Unable to delete student record.', { cause: error });
  }
}
