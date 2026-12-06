import { z } from 'zod';
import { toWesternDigits } from '../../utils/digits.js';

export const loginSchema = z.object({
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(256),
});

export type LoginInput = z.infer<typeof loginSchema>;


export const createUserSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(10, 'Password must be at least 10 characters.')
    .max(128, 'Password must be at most 128 characters.')
    .refine((value) => /[A-Z]/.test(value), {
      message: 'Password must contain at least one uppercase letter.',
    })
    .refine((value) => /[a-z]/.test(value), {
      message: 'Password must contain at least one lowercase letter.',
    })
    .refine((value) => /[^A-Za-z0-9]/.test(value), {
      message: 'Password must contain at least one special character.',
    }),
  // Citizens sign up themselves; this endpoint only creates staff accounts.
  role: z.enum(['admin', 'department_manager', 'employee']),
  department_id: z.string().guid('department_id must be a valid UUID').optional(),
  national_id: z.string()
    .trim()
    .transform(toWesternDigits)
    .refine((value) => /^\d{14}$/.test(value), {
      message: 'National ID must contain exactly 14 digits.',
    }),
}).superRefine((value, ctx) => {
  if (value.role === 'admin' && value.department_id) {
    ctx.addIssue({ code: 'custom', path: ['department_id'], message: 'Admin accounts cannot have a department.' });
  }
  if (value.role !== 'admin' && !value.department_id) {
    ctx.addIssue({ code: 'custom', path: ['department_id'], message: 'department_id is required for department managers and employees.' });
  }
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const promoteUserParamsSchema = z.object({
  id: z.string().guid('User ID must be a valid UUID'),
});

export const promoteUserBodySchema = z.object({
  role: z.literal('department_manager', {
    message: 'Promotion is only allowed to department_manager',
  }),
});

export type PromoteUserInput = z.infer<typeof promoteUserBodySchema>;

export const updateUserBodySchema = z
  .object({
    display_name: z
      .string()
      .trim()
      .min(2, 'Display name must be at least 2 characters')
      .max(120, 'Display name must be at most 120 characters')
      .optional(),
    full_name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(120, 'Full name must be at most 120 characters')
      .optional(),
    department_id: z.string().guid('department_id must be a valid UUID').nullable().optional(),
    is_active: z.boolean().optional(),
  })
  .refine(
    (value) =>
      value.display_name !== undefined ||
      value.full_name !== undefined ||
      value.department_id !== undefined ||
      value.is_active !== undefined,
    { message: 'At least one updatable field must be provided' },
  );

export type UpdateUserInput = z.infer<typeof updateUserBodySchema>;

export const updateUserRoleBodySchema = z.object({
  role: z.enum(['admin', 'department_manager', 'employee', 'citizen'], {
    message: 'Role must be one of: admin, department_manager, employee, citizen',
  }),
  department_id: z.string().guid('department_id must be a valid UUID').nullable().optional(),
});

export type UpdateUserRoleInput = z.infer<typeof updateUserRoleBodySchema>;

export const updateUserStatusBodySchema = z.object({
  is_active: z.boolean({
    message: 'is_active must be a boolean',
  }),
});

export type UpdateUserStatusInput = z.infer<typeof updateUserStatusBodySchema>;

