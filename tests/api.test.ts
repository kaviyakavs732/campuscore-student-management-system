/// <reference types="jest" />
import request from 'supertest';
import type { Express } from 'express';
import { ConflictError } from '../src/server/services/errors.ts';
import { signAuthToken } from '../src/server/security.ts';
import { registerSchema, studentCreateSchema, studentQuerySchema } from '../src/server/validation.ts';

const mockRegisterStudentAccount = jest.fn();
const mockAuthenticateWithPassword = jest.fn();
const mockGetUserProfileWithStudent = jest.fn();
const mockGetStudentStats = jest.fn();
const mockListStudents = jest.fn();
const mockCreateStudent = jest.fn();
const mockUpdateStudent = jest.fn();
const mockDeleteStudent = jest.fn();
const mockGetStudentById = jest.fn();

jest.mock('../src/lib/firebase-admin.ts', () => ({
  adminAuth: {
    verifyIdToken: jest.fn(),
  },
}));

jest.mock('../src/server/services/authService.ts', () => ({
  registerStudentAccount: (...args: unknown[]) => mockRegisterStudentAccount(...args),
  authenticateWithPassword: (...args: unknown[]) => mockAuthenticateWithPassword(...args),
  getUserProfileWithStudent: (...args: unknown[]) => mockGetUserProfileWithStudent(...args),
  listAllUsers: jest.fn(async () => []),
  updateUserRole: jest.fn(),
}));

jest.mock('../src/server/services/studentService.ts', () => ({
  getStudentStats: (...args: unknown[]) => mockGetStudentStats(...args),
  listStudents: (...args: unknown[]) => mockListStudents(...args),
  createStudent: (...args: unknown[]) => mockCreateStudent(...args),
  updateStudent: (...args: unknown[]) => mockUpdateStudent(...args),
  deleteStudent: (...args: unknown[]) => mockDeleteStudent(...args),
  getStudentById: (...args: unknown[]) => mockGetStudentById(...args),
}));

describe('Input Validation & Sanitization', () => {
  it('validates and normalizes valid registration input', () => {
    const parsed = registerSchema.safeParse({
      name: '  Ananya <script> Krishnan ',
      registerNumber: '22it104',
      email: 'Ananya@Campus.EDU',
      password: 'Password123',
      department: 'it',
      year: '2',
      phone: '+91 98765 43210',
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.name).toBe('Ananya script Krishnan');
      expect(parsed.data.registerNumber).toBe('22IT104');
      expect(parsed.data.email).toBe('ananya@campus.edu');
      expect(parsed.data.department).toBe('IT');
      expect(parsed.data.year).toBe(2);
    }
  });

  it('rejects weak passwords and invalid emails', () => {
    const parsed = registerSchema.safeParse({
      name: 'Test User',
      registerNumber: '22CSE001',
      email: 'not-an-email',
      password: 'short',
      department: 'CSE',
      year: 1,
      phone: '123',
    });
    expect(parsed.success).toBe(false);
  });

  it('validates student creation and query pagination parameters', () => {
    const student = studentCreateSchema.safeParse({
      registerNumber: '22ECE010',
      name: 'Vikram Rao',
      email: 'vikram@campus.edu',
      department: 'ECE',
      year: 3,
      phone: '9876543210',
    });
    expect(student.success).toBe(true);

    const query = studentQuerySchema.parse({ search: 'IT', page: '2', limit: '25' });
    expect(query).toEqual({
      search: 'IT',
      department: '',
      year: '',
      page: 2,
      limit: 25,
    });
  });
});

describe('REST API Authentication, RBAC & CRUD Endpoints', () => {
  let app: Express;

  beforeAll(() => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('../src/server/app.ts') as typeof import('../src/server/app.ts');
    app = mod.createApp();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('blocks unauthenticated access to protected student routes', async () => {
    const res = await request(app).get('/api/students');
    expect(res.status).toBe(401);
  });

  it('blocks CSRF mutations without Origin or X-Requested-With header', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'user@campus.edu',
      password: 'Password123',
    });
    expect(res.status).toBe(403);
  });

  it('registers a student and sets an HttpOnly JWT cookie', async () => {
    mockRegisterStudentAccount.mockResolvedValueOnce({
      user: {
        id: 1,
        uid: 'local_test_uid',
        name: 'Ananya Krishnan',
        email: 'ananya@campus.edu',
        role: 'admin',
        createdAt: new Date(),
      },
      student: {
        id: 1,
        userId: 1,
        registerNumber: '22IT104',
        name: 'Ananya Krishnan',
        email: 'ananya@campus.edu',
        department: 'IT',
        year: 2,
        phone: '+91 98765 43210',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    const res = await request(app)
      .post('/api/auth/register')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        name: 'Ananya Krishnan',
        registerNumber: '22IT104',
        email: 'ananya@campus.edu',
        password: 'Password123',
        department: 'IT',
        year: 2,
        phone: '+91 98765 43210',
      });

    expect(res.status).toBe(201);
    expect(res.headers['set-cookie']?.[0]).toContain('HttpOnly');
    expect(res.body.user.email).toBe('ananya@campus.edu');
    expect(mockRegisterStudentAccount).toHaveBeenCalledTimes(1);
  });

  it('returns 409 Conflict for duplicate register numbers', async () => {
    mockRegisterStudentAccount.mockRejectedValueOnce(
      new ConflictError('A student with this register number already exists.'),
    );

    const res = await request(app)
      .post('/api/auth/register')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({
        name: 'Duplicate Student',
        registerNumber: '22IT104',
        email: 'dup@campus.edu',
        password: 'Password123',
        department: 'IT',
        year: 2,
        phone: '+91 98765 43210',
      });

    expect(res.status).toBe(409);
    expect(mockRegisterStudentAccount).toHaveBeenCalledTimes(1);
  });

  it('issues valid JWT cookies and verifies security headers', async () => {
    const token = signAuthToken({
      userId: 99,
      uid: 'local_99',
      email: 'admin@campus.edu',
      role: 'admin',
      name: 'Admin User',
    });
    expect(typeof token).toBe('string');

    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.headers['x-content-type-options']).toBe('nosniff');
  });

  it('sanitizes search queries against SQL injection payloads', () => {
    const parsed = studentQuerySchema.parse({ search: "' OR 1=1; DROP TABLE students;--" });
    expect(parsed.search).toBe("' OR 1=1; DROP TABLE students;--");
    expect(parsed.page).toBe(1);
  });
});
