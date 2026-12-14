import { Router } from 'express';
import { requireAuth, requireRole, type AuthRequest } from '../middleware/auth.ts';
import {
  authRateLimiter,
  clearAuthCookie,
  csrfProtect,
  setAuthCookie,
  signAuthToken,
} from '../security.ts';
import {
  authenticateWithPassword,
  getUserProfileWithStudent,
  listAllUsers,
  registerStudentAccount,
  updateUserRole,
} from '../services/authService.ts';
import { AppError } from '../services/errors.ts';
import { loginSchema, registerSchema, roleUpdateSchema } from '../validation.ts';

const router = Router();

router.post('/register', authRateLimiter, csrfProtect, async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? 'Invalid registration details.',
      issues: parsed.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  try {
    const result = await registerStudentAccount(parsed.data);
    const token = signAuthToken({
      userId: result.user.id,
      uid: result.user.uid,
      email: result.user.email,
      role: result.user.role,
      name: result.user.name,
    });
    setAuthCookie(res, token);

    res.status(201).json({
      message: 'Registration completed successfully.',
      user: result.user,
      student: result.student,
    });
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error('Unexpected error during registration:', error);
    res.status(500).json({ error: 'Unable to process registration.' });
  }
});

router.post('/login', authRateLimiter, csrfProtect, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message ?? 'Invalid login credentials.',
    });
    return;
  }

  try {
    const user = await authenticateWithPassword(parsed.data);
    const token = signAuthToken({
      userId: user.id,
      uid: user.uid,
      email: user.email,
      role: user.role,
      name: user.name,
    });
    setAuthCookie(res, token);

    res.json({
      message: 'Signed in successfully.',
      user,
    });
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error('Unexpected error during login:', error);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

router.post('/google', authRateLimiter, requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await getUserProfileWithStudent(req.authUser!.id);
    res.json({
      message: 'Google authentication verified.',
      user: profile.user,
      student: profile.student,
    });
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error('Unexpected error during Google sign-in:', error);
    res.status(500).json({ error: 'Unable to verify Google account.' });
  }
});

router.post('/logout', csrfProtect, (_req, res) => {
  clearAuthCookie(res);
  res.json({ message: 'Signed out successfully.' });
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await getUserProfileWithStudent(req.authUser!.id);
    res.json(profile);
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    console.error('Unexpected error loading profile:', error);
    res.status(500).json({ error: 'Unable to load session profile.' });
  }
});

router.get('/users', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const accounts = await listAllUsers();
    res.json({ users: accounts });
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    res.status(500).json({ error: 'Unable to load user accounts.' });
  }
});

router.patch('/users/:id/role', requireAuth, requireRole('admin'), csrfProtect, async (req: AuthRequest, res) => {
  const targetId = Number(req.params.id);
  if (!Number.isInteger(targetId) || targetId <= 0) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }

  const parsed = roleUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Role must be admin, staff, or student.' });
    return;
  }

  if (targetId === req.authUser!.id && parsed.data.role !== 'admin') {
    res.status(400).json({ error: 'You cannot remove your own admin privileges.' });
    return;
  }

  try {
    const updated = await updateUserRole(targetId, parsed.data.role);
    res.json({ user: updated });
  } catch (error) {
    if (error instanceof AppError) {
      res.status(error.statusCode).json({ error: error.message });
      return;
    }
    res.status(500).json({ error: 'Unable to update user role.' });
  }
});

export default router;
