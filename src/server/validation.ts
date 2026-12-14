import { z } from 'zod';

export function sanitizeText(value: string): string {
  return value.replace(/[<>]/g, '').trim().replace(/\s+/g, ' ');
}

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Student name must be at least 2 characters.')
    .max(100, 'Student name cannot exceed 100 characters.')
    .transform(sanitizeText),
  registerNumber: z
    .string()
    .trim()
    .min(3, 'Register number must be at least 3 characters.')
    .max(30, 'Register number cannot exceed 30 characters.')
    .regex(/^[A-Za-z0-9\-_]+$/, 'Register number may only contain letters, numbers, hyphens, or underscores.')
    .transform((val) => val.toUpperCase()),
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .max(160, 'Email cannot exceed 160 characters.')
    .transform((val) => val.toLowerCase()),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password cannot exceed 128 characters.')
    .regex(/^(?=.*[A-Za-z])(?=.*\d).+$/, 'Password must include at least one letter and one number.'),
  department: z
    .string()
    .trim()
    .min(2, 'Department is required.')
    .max(40, 'Department cannot exceed 40 characters.')
    .transform((val) => sanitizeText(val).toUpperCase()),
  year: z.coerce
    .number()
    .int('Year of study must be a whole number.')
    .min(1, 'Year of study must be between 1 and 4.')
    .max(4, 'Year of study must be between 1 and 4.'),
  phone: z
    .string()
    .trim()
    .min(7, 'Phone number must be at least 7 digits.')
    .max(20, 'Phone number cannot exceed 20 characters.')
    .regex(/^[+0-9()\-\s]+$/, 'Phone number contains invalid characters.')
    .refine((val) => val.replace(/\D/g, '').length >= 7, 'Phone number must include at least 7 digits.'),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .transform((val) => val.toLowerCase()),
  password: z.string().min(1, 'Password is required.').max(128),
});

export const studentCreateSchema = z.object({
  registerNumber: registerSchema.shape.registerNumber,
  name: registerSchema.shape.name,
  email: registerSchema.shape.email,
  department: registerSchema.shape.department,
  year: registerSchema.shape.year,
  phone: registerSchema.shape.phone,
});

export const studentUpdateSchema = studentCreateSchema;

export const studentQuerySchema = z.object({
  search: z
    .string()
    .optional()
    .default('')
    .transform((val) => sanitizeText(val).slice(0, 100)),
  department: z
    .string()
    .optional()
    .default('')
    .transform((val) => sanitizeText(val).toUpperCase().slice(0, 40)),
  year: z
    .union([z.literal(''), z.coerce.number().int().min(1).max(4)])
    .optional()
    .default(''),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

export const roleUpdateSchema = z.object({
  role: z.enum(['admin', 'staff', 'student']),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type StudentCreateInput = z.infer<typeof studentCreateSchema>;
export type StudentUpdateInput = z.infer<typeof studentUpdateSchema>;
export type StudentQueryInput = z.infer<typeof studentQuerySchema>;
