import { Router } from 'express';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.ts';
import { csrfProtect } from '../security.ts';
import { AppError } from '../services/errors.ts';
import {
  createStudent,
  deleteStudent,
  getStudentById,
  getStudentStats,
  listStudents,
  updateStudent,
} from '../services/studentService.ts';
import { studentCreateSchema, studentQuerySchema, studentUpdateSchema } from '../validation.ts';

const router = Router();

router.use(requireAuth);

router.get('/stats', async (_req, res) => {
  try {
    const stats = await getStudentStats();
    res.json(stats);
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    res.status(500).json({ error: 'Unable to load dashboard statistics.' });
  }
});

router.get('/', async (req, res) => {
  const parsed = studentQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? 'Invalid query parameters.',
    });
    return;
  }

  try {
    const result = await listStudents(parsed.data);
    res.json(result);
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    res.status(500).json({ error: 'Unable to retrieve student records.' });
  }
});

router.get('/:id', async (req, res) => {
  const studentId = Number(req.params.id);
  if (!Number.isInteger(studentId) || studentId <= 0) {
    res.status(400).json({ error: 'Invalid student ID.' });
    return;
  }

  try {
    const student = await getStudentById(studentId);
    res.json({ student });
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    res.status(500).json({ error: 'Unable to retrieve student record.' });
  }
});

router.post('/', requireRole('admin', 'staff'), csrfProtect, async (req, res) => {
  const parsed = studentCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? 'Invalid student details.',
      issues: parsed.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  try {
    const student = await createStudent(parsed.data);
    res.status(201).json({
      message: 'Student added successfully.',
      student,
    });
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    res.status(500).json({ error: 'Unable to add student record.' });
  }
});

router.put('/:id', csrfProtect, async (req: AuthRequest, res) => {
  const studentId = Number(req.params.id);
  if (!Number.isInteger(studentId) || studentId <= 0) {
    res.status(400).json({ error: 'Invalid student ID.' });
    return;
  }

  const parsed = studentUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? 'Invalid student details.',
      issues: parsed.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  try {
    const existing = await getStudentById(studentId);
    const isAdminOrStaff = req.authUser!.role === 'admin' || req.authUser!.role === 'staff';
    const isOwnRecord = existing.userId !== null && existing.userId === req.authUser!.id;

    if (!isAdminOrStaff && !isOwnRecord) {
      res.status(403).json({
        error: 'Forbidden: Only admins, staff, or the record owner can edit this student.',
      });
      return;
    }

    const updated = await updateStudent(studentId, parsed.data);
    res.json({
      message: 'Student record updated successfully.',
      student: updated,
    });
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    res.status(500).json({ error: 'Unable to update student record.' });
  }
});

router.delete('/:id', requireRole('admin', 'staff'), csrfProtect, async (req, res) => {
  const studentId = Number(req.params.id);
  if (!Number.isInteger(studentId) || studentId <= 0) {
    res.status(400).json({ error: 'Invalid student ID.' });
    return;
  }

  try {
    await deleteStudent(studentId);
    res.json({
      message: 'Student record deleted successfully.',
    });
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    res.status(500).json({ error: 'Unable to delete student record.' });
  }
});

export default router;
