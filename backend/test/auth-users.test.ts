import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import * as clientModule from '../src/db/client.js';
import { createUserSchema } from '../src/modules/auth/schema.js';

const DEPT = '11111111-1111-4111-8111-111111111111';
const base = { full_name: 'Test User', email: 'Staff@Example.com', password: 'A-long-password!', national_id: '29901011234567' };

function mockDb(opts: { callerRole: string; deptExists?: boolean }) {
  const profileUpdates: Record<string, unknown>[] = [];
  const createUser = vi.fn().mockResolvedValue({ data: { user: { id: 'new-user' } }, error: null });
  const supabase = {
    auth: {
      getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'caller' } }, error: null }),
      admin: { createUser, deleteUser: vi.fn() },
    },
    from: vi.fn((table: string) => {
      if (table === 'departments') {
        return { select: vi.fn().mockReturnThis(), eq: vi.fn().mockReturnThis(), maybeSingle: vi.fn().mockResolvedValue({ data: opts.deptExists === false ? null : { id: DEPT }, error: null }) };
      }
      return {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: { id: 'caller', role: opts.callerRole, department_id: DEPT, full_name: 'C' }, error: null }),
        update: vi.fn((v: Record<string, unknown>) => { profileUpdates.push(v); return { eq: vi.fn().mockResolvedValue({ error: null }) }; }),
      };
    }),
  };
  vi.spyOn(clientModule, 'getSupabaseAdmin').mockReturnValue(supabase as unknown as import('@supabase/supabase-js').SupabaseClient);
  return { createUser, profileUpdates };
}
afterEach(() => vi.restoreAllMocks());
const post = (body: object) => request(app).post('/v1/auth/users').set('Authorization', 'Bearer t').send(body);

describe('createUserSchema', () => {
  it.each([
    ['legacy authority role', { ...base, role: 'authority', department_id: DEPT }],
    ['citizen role', { ...base, role: 'citizen' }],
    ['arbitrary role', { ...base, role: 'superadmin', department_id: DEPT }],
    ['employee without department', { ...base, role: 'employee' }],
    ['manager without department', { ...base, role: 'department_manager' }],
    ['admin with a department', { ...base, role: 'admin', department_id: DEPT }],
    ['malformed department id', { ...base, role: 'employee', department_id: 'nope' }],
    ['password shorter than 10 chars', { ...base, role: 'admin', password: 'Abc!12345' }],
    ['password longer than 128 chars', { ...base, role: 'admin', password: 'Aa!' + 'x'.repeat(126) }],
    ['password missing uppercase letter', { ...base, role: 'admin', password: 'all-lowercase!' }],
    ['password missing lowercase letter', { ...base, role: 'admin', password: 'ALL-UPPERCASE!' }],
    ['password missing special character', { ...base, role: 'admin', password: 'NoSpecialChar123' }],
  ])('rejects %s', (_n, body) => {
    expect(createUserSchema.safeParse(body).success).toBe(false);
  });
  it('accepts strong password without numbers and preserves password characters without trimming', () => {
    const pw = ' StrongPass! ';
    const parsed = createUserSchema.safeParse({ ...base, role: 'admin', password: pw });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.password).toBe(pw);
    }
  });
  it('accepts admin, manager and employee, and converts Arabic digits in the national id', () => {
    expect(createUserSchema.safeParse({ ...base, role: 'admin' }).success).toBe(true);
    expect(createUserSchema.safeParse({ ...base, role: 'department_manager', department_id: DEPT }).success).toBe(true);
    const r = createUserSchema.safeParse({ ...base, role: 'employee', department_id: DEPT, national_id: '٢٩٩٠١٠١١٢٣٤٥٦٧' });
    expect(r.success && r.data.national_id).toBe('29901011234567');
  });
});

describe('POST /v1/auth/users', () => {
  it('401 without a token', async () => {
    expect((await request(app).post('/v1/auth/users').send({})).status).toBe(401);
  });
  it.each(['citizen', 'employee', 'department_manager'])('403 when the caller is %s (no self-promotion)', async (callerRole) => {
    const { createUser } = mockDb({ callerRole });
    const res = await post({ ...base, role: 'admin' });
    expect(res.status).toBe(403);
    expect(createUser).not.toHaveBeenCalled();
  });
  it('400 and no account created when the department does not exist', async () => {
    const { createUser } = mockDb({ callerRole: 'admin', deptExists: false });
    const res = await post({ ...base, role: 'employee', department_id: DEPT });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DEPARTMENT');
    expect(createUser).not.toHaveBeenCalled();
  });
  it('admin creates an employee with role and department stored', async () => {
    const { profileUpdates } = mockDb({ callerRole: 'admin' });
    const res = await post({ ...base, role: 'employee', department_id: DEPT });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ role: 'employee', department_id: DEPT, email: 'staff@example.com' });
    expect(profileUpdates[0]).toMatchObject({ role: 'employee', department_id: DEPT });
  });
  it('400 with fieldErrors when password fails strong password rules', async () => {
    const { createUser } = mockDb({ callerRole: 'admin' });
    const res = await post({ ...base, role: 'admin', password: 'weakpassword' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details?.fieldErrors?.password?.length).toBeGreaterThan(0);
    expect(createUser).not.toHaveBeenCalled();
  });
  it('admin account is stored without a department', async () => {
    const { profileUpdates } = mockDb({ callerRole: 'admin' });
    const res = await post({ ...base, role: 'admin' });
    expect(res.status).toBe(201);
    expect(profileUpdates[0]).toMatchObject({ role: 'admin', department_id: null });
  });
});

describe('PATCH /v1/auth/users/:id/promote', () => {
  const TARGET = '22222222-2222-4222-8222-222222222222';
  const promote = (id = TARGET, body: object = { role: 'department_manager' }, token = 'Bearer t') =>
    request(app)
      .patch(`/v1/auth/users/${id}/promote`)
      .set('Authorization', token)
      .send(body);

  function mockPromote(opts: {
    callerRole: string;
    targetExists?: boolean;
    targetRole?: string;
    targetDept?: string | null;
    concurrentConflict?: boolean;
  }) {
    const updates: Record<string, unknown>[] = [];
    const supabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: 'caller' } }, error: null }),
      },
      from: vi.fn((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn((col: string, val: string) => {
              if (val === 'caller') {
                return {
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: { id: 'caller', role: opts.callerRole, department_id: null, full_name: 'Admin' },
                    error: null,
                  }),
                };
              }
              // target user
              if (opts.targetExists === false) {
                return { maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }) };
              }
              return {
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: TARGET,
                    role: opts.targetRole ?? 'employee',
                    department_id: opts.targetDept !== undefined ? opts.targetDept : DEPT,
                    email: 'employee@example.com',
                    full_name: 'Emp',
                  },
                  error: null,
                }),
              };
            }),
            update: vi.fn((v: Record<string, unknown>) => {
              updates.push(v);
              const updateBuilder: Record<string, unknown> = {};
              updateBuilder.eq = vi.fn().mockReturnValue(updateBuilder);
              updateBuilder.select = vi.fn().mockReturnValue({
                maybeSingle: vi.fn().mockResolvedValue(
                  opts.concurrentConflict
                    ? { data: null, error: null }
                    : {
                        data: {
                          id: TARGET,
                          role: 'department_manager',
                          department_id: opts.targetDept !== undefined ? opts.targetDept : DEPT,
                          email: 'employee@example.com',
                          full_name: 'Emp',
                        },
                        error: null,
                      },
                ),
                single: vi.fn().mockResolvedValue({
                  data: {
                    id: TARGET,
                    role: 'department_manager',
                    department_id: opts.targetDept !== undefined ? opts.targetDept : DEPT,
                    email: 'employee@example.com',
                    full_name: 'Emp',
                  },
                  error: null,
                }),
              });
              return updateBuilder;
            }),
          };
        }
        return {};
      }),
    };
    vi.spyOn(clientModule, 'getSupabaseAdmin').mockReturnValue(supabase as unknown as import('@supabase/supabase-js').SupabaseClient);
    return { updates };
  }

  it('401 without a token', async () => {
    const res = await request(app).patch(`/v1/auth/users/${TARGET}/promote`).send({ role: 'department_manager' });
    expect(res.status).toBe(401);
  });

  it.each(['citizen', 'employee', 'department_manager'])(
    '403 when caller is %s',
    async (callerRole) => {
      mockPromote({ callerRole });
      const res = await promote();
      expect(res.status).toBe(403);
    },
  );

  it('400 when attempting to promote to admin or invalid role', async () => {
    mockPromote({ callerRole: 'admin' });
    const res = await promote(TARGET, { role: 'admin' });
    expect(res.status).toBe(400);
  });

  it('404 when target user does not exist', async () => {
    mockPromote({ callerRole: 'admin', targetExists: false });
    const res = await promote();
    expect(res.status).toBe(404);
  });

  it.each(['citizen', 'department_manager', 'admin'])(
    '400 when target user role is %s (not employee)',
    async (targetRole) => {
      mockPromote({ callerRole: 'admin', targetRole });
      const res = await promote();
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_PROMOTION');
    },
  );

  it('400 when target employee has no assigned department', async () => {
    mockPromote({ callerRole: 'admin', targetRole: 'employee', targetDept: null });
    const res = await promote();
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PROMOTION');
  });

  it('409 when target employee role or department changes concurrently during promotion', async () => {
    mockPromote({ callerRole: 'admin', targetRole: 'employee', targetDept: DEPT, concurrentConflict: true });
    const res = await promote();
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('PROMOTION_CONFLICT');
  });

  it('200 when admin promotes employee to department_manager, preserving department', async () => {
    const { updates } = mockPromote({ callerRole: 'admin', targetRole: 'employee', targetDept: DEPT });
    const res = await promote();
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({
      id: TARGET,
      role: 'department_manager',
      department_id: DEPT,
    });
    expect(updates[0]).toMatchObject({ role: 'department_manager' });
  });
});

describe('PATCH /v1/auth/users/:id', () => {
  const CALLER = '33333333-3333-4333-8333-333333333333';
  const TARGET = '22222222-2222-4222-8222-222222222222';
  const NEW_DEPT = '44444444-4444-4444-8444-444444444444';

  const patchUser = (id = TARGET, body: object = { display_name: 'Updated Name' }) =>
    request(app)
      .patch(`/v1/auth/users/${id}`)
      .set('Authorization', 'Bearer t')
      .send(body);

  function mockUpdate(opts: {
    callerRole: string;
    targetExists?: boolean;
    targetRole?: string;
    targetDept?: string | null;
    deptExists?: boolean;
    activeWorkOrderError?: boolean;
  }) {
    const updates: Record<string, unknown>[] = [];
    const supabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: CALLER } }, error: null }),
      },
      from: vi.fn((table: string) => {
        if (table === 'departments') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: opts.deptExists === false ? null : { id: NEW_DEPT },
              error: null,
            }),
          };
        }

        return {
          select: vi.fn().mockReturnThis(),
          eq: vi.fn((_col: string, val: string) => {
            if (val === CALLER) {
              return {
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: CALLER,
                    role: opts.callerRole,
                    department_id: null,
                    full_name: 'Admin User',
                    is_active: true,
                  },
                  error: null,
                }),
              };
            }
            return {
              maybeSingle: vi.fn().mockResolvedValue({
                data:
                  opts.targetExists === false
                    ? null
                    : {
                        id: val,
                        role: opts.targetRole ?? 'employee',
                        department_id: opts.targetDept !== undefined ? opts.targetDept : DEPT,
                        email: 'emp@example.com',
                        full_name: 'Old Name',
                        display_name: 'Old Name',
                        is_active: true,
                      },
                error: null,
              }),
            };
          }),
          update: vi.fn((payload: Record<string, unknown>) => {
            updates.push(payload);
            return {
              eq: vi.fn().mockReturnValue({
                select: vi.fn().mockReturnValue({
                  maybeSingle: vi.fn().mockResolvedValue(
                    opts.activeWorkOrderError
                      ? {
                          data: null,
                          error: {
                            message:
                              'Cannot change employee role, department, or deactivate account while active work orders are assigned',
                          },
                        }
                      : {
                          data: {
                            id: TARGET,
                            role: opts.targetRole ?? 'employee',
                            full_name: (payload.full_name as string | undefined) ?? 'Old Name',
                            display_name: (payload.display_name as string | undefined) ?? 'Old Name',
                            email: 'emp@example.com',
                            national_id: '29901011234567',
                            phone_number: null,
                            department_id:
                              payload.department_id !== undefined
                                ? payload.department_id
                                : (opts.targetDept ?? DEPT),
                            is_active:
                              payload.is_active !== undefined ? payload.is_active : true,
                            created_at: '2026-01-01T00:00:00.000Z',
                          },
                          error: null,
                        },
                  ),
                }),
              }),
            };
          }),
        };
      }),
    };

    vi.spyOn(clientModule, 'getSupabaseAdmin').mockReturnValue(
      supabase as unknown as import('@supabase/supabase-js').SupabaseClient,
    );
    return { updates };
  }

  it('401 without a token', async () => {
    const res = await request(app).patch(`/v1/auth/users/${TARGET}`).send({ display_name: 'New' });
    expect(res.status).toBe(401);
  });

  it.each(['citizen', 'employee', 'department_manager'])(
    '403 when caller is %s',
    async (callerRole) => {
      mockUpdate({ callerRole });
      const res = await patchUser();
      expect(res.status).toBe(403);
    },
  );

  it('400 when body has no updatable fields', async () => {
    mockUpdate({ callerRole: 'admin' });
    const res = await patchUser(TARGET, {});
    expect(res.status).toBe(400);
  });

  it('400 when admin tries to deactivate their own account', async () => {
    mockUpdate({ callerRole: 'admin' });
    const res = await patchUser(CALLER, { is_active: false });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CANNOT_DEACTIVATE_SELF');
  });

  it.each(['admin', 'citizen'])(
    '400 when assigning a department to a %s account',
    async (targetRole) => {
      mockUpdate({ callerRole: 'admin', targetRole, targetDept: null });
      const res = await patchUser(TARGET, { department_id: NEW_DEPT });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_DEPARTMENT');
    },
  );

  it('400 when clearing department_id on a department_manager', async () => {
    mockUpdate({ callerRole: 'admin', targetRole: 'department_manager', targetDept: DEPT });
    const res = await patchUser(TARGET, { department_id: null });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DEPARTMENT');
  });

  it('400 when target department does not exist', async () => {
    mockUpdate({ callerRole: 'admin', targetRole: 'employee', deptExists: false });
    const res = await patchUser(TARGET, { department_id: NEW_DEPT });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DEPARTMENT');
  });

  it('404 when target user does not exist', async () => {
    mockUpdate({ callerRole: 'admin', targetExists: false });
    const res = await patchUser(TARGET, { display_name: 'Valid Name' });
    expect(res.status).toBe(404);
  });

  it('409 when DB guard blocks change due to active work orders', async () => {
    mockUpdate({ callerRole: 'admin', targetRole: 'employee', activeWorkOrderError: true });
    const res = await patchUser(TARGET, { is_active: false });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ACTIVE_WORK_ORDERS_CONFLICT');
  });

  it('200 when admin updates display_name, department_id, and is_active', async () => {
    const { updates } = mockUpdate({ callerRole: 'admin', targetRole: 'employee' });
    const res = await patchUser(TARGET, {
      display_name: 'Ahmed Hassan',
      department_id: NEW_DEPT,
      is_active: false,
    });
    expect(res.status).toBe(200);
    expect(updates[0]).toEqual({
      display_name: 'Ahmed Hassan',
      department_id: NEW_DEPT,
      is_active: false,
    });
    expect(res.body.user).toMatchObject({
      id: TARGET,
      display_name: 'Ahmed Hassan',
      department_id: NEW_DEPT,
      is_active: false,
    });
  });
});

describe('PATCH /v1/auth/users/:id/role', () => {
  const CALLER = '33333333-3333-4333-8333-333333333333';
  const TARGET = '22222222-2222-4222-8222-222222222222';
  const NEW_DEPT = '44444444-4444-4444-8444-444444444444';

  const patchRole = (id = TARGET, body: object = { role: 'department_manager' }) =>
    request(app)
      .patch(`/v1/auth/users/${id}/role`)
      .set('Authorization', 'Bearer t')
      .send(body);

  function mockRoleChange(opts: {
    callerRole: string;
    targetExists?: boolean;
    targetRole?: string;
    targetDept?: string | null;
    targetActive?: boolean;
    deptExists?: boolean;
    concurrentConflict?: boolean;
    activeWorkOrderError?: boolean;
  }) {
    const updates: Record<string, unknown>[] = [];
    const targetRole = opts.targetRole ?? 'employee';
    const targetDept = opts.targetDept !== undefined ? opts.targetDept : DEPT;
    const targetActive = opts.targetActive ?? true;

    const supabase = {
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: CALLER } }, error: null }),
      },
      from: vi.fn((table: string) => {
        if (table === 'departments') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: opts.deptExists === false ? null : { id: targetDept ?? NEW_DEPT },
              error: null,
            }),
          };
        }

        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn((_col: string, val: string) => {
              if (val === CALLER) {
                return {
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: CALLER,
                      role: opts.callerRole,
                      department_id: null,
                      full_name: 'Admin User',
                      is_active: true,
                    },
                    error: null,
                  }),
                };
              }
              return {
                maybeSingle: vi.fn().mockResolvedValue({
                  data:
                    opts.targetExists === false
                      ? null
                      : {
                          id: val,
                          role: targetRole,
                          department_id: targetDept,
                          email: 'target@example.com',
                          full_name: 'Target User',
                          display_name: 'Target User',
                          national_id: '29901011234567',
                          phone_number: null,
                          is_active: targetActive,
                          created_at: '2026-01-01T00:00:00.000Z',
                        },
                  error: null,
                }),
              };
            }),
          }),
          update: vi.fn((payload: Record<string, unknown>) => {
            updates.push(payload);
            return {
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockReturnValue({
                    select: vi.fn().mockReturnValue({
                      maybeSingle: vi.fn().mockResolvedValue(
                        opts.activeWorkOrderError
                          ? {
                              data: null,
                              error: {
                                message:
                                  'Cannot change employee role, department, or deactivate account while active work orders are assigned',
                              },
                            }
                          : opts.concurrentConflict
                            ? { data: null, error: null }
                            : {
                                data: {
                                  id: TARGET,
                                  role: payload.role,
                                  department_id: targetDept,
                                  email: 'target@example.com',
                                  full_name: 'Target User',
                                  display_name: 'Target User',
                                  national_id: '29901011234567',
                                  phone_number: null,
                                  is_active: targetActive,
                                  created_at: '2026-01-01T00:00:00.000Z',
                                },
                                error: null,
                              },
                      ),
                    }),
                  }),
                }),
              }),
            };
          }),
        };
      }),
    };

    vi.spyOn(clientModule, 'getSupabaseAdmin').mockReturnValue(
      supabase as unknown as import('@supabase/supabase-js').SupabaseClient,
    );
    return { updates };
  }

  // Allowed transition: Employee -> Department Manager
  it('200 when admin promotes employee to department_manager and preserves department_id', async () => {
    const { updates } = mockRoleChange({ callerRole: 'admin', targetRole: 'employee', targetDept: DEPT });
    const res = await patchRole(TARGET, { role: 'department_manager' });
    expect(res.status).toBe(200);
    expect(updates[0]).toEqual({ role: 'department_manager' });
    expect(res.body.user).toMatchObject({ id: TARGET, role: 'department_manager', department_id: DEPT });
  });

  it('200 when admin promotes employee to department_manager passing the same department_id', async () => {
    const { updates } = mockRoleChange({ callerRole: 'admin', targetRole: 'employee', targetDept: DEPT });
    const res = await patchRole(TARGET, { role: 'department_manager', department_id: DEPT });
    expect(res.status).toBe(200);
    expect(updates[0]).toEqual({ role: 'department_manager' });
    expect(res.body.user).toMatchObject({ id: TARGET, role: 'department_manager', department_id: DEPT });
  });

  // Forbidden transitions -> 403 ROLE_TRANSITION_NOT_ALLOWED
  it.each([
    ['employee', 'admin', DEPT],
    ['employee', 'citizen', DEPT],
    ['employee', 'employee', DEPT],
    ['department_manager', 'admin', DEPT],
    ['department_manager', 'citizen', DEPT],
    ['department_manager', 'employee', DEPT],
    ['department_manager', 'department_manager', DEPT],
    ['citizen', 'employee', null],
    ['citizen', 'department_manager', null],
    ['citizen', 'admin', null],
    ['admin', 'employee', null],
    ['admin', 'department_manager', null],
    ['admin', 'citizen', null],
    ['authority', 'department_manager', DEPT],
    ['authority', 'employee', DEPT],
  ])(
    '403 ROLE_TRANSITION_NOT_ALLOWED when attempting %s -> %s',
    async (targetRole, requestedRole, targetDept) => {
      const { updates } = mockRoleChange({ callerRole: 'admin', targetRole, targetDept });
      const res = await patchRole(TARGET, { role: requestedRole });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ROLE_TRANSITION_NOT_ALLOWED');
      expect(updates).toHaveLength(0);
    },
  );

  // Unauthorized / non-admin caller
  it('401 without an authentication token', async () => {
    const res = await request(app).patch(`/v1/auth/users/${TARGET}/role`).send({ role: 'department_manager' });
    expect(res.status).toBe(401);
  });

  it.each(['citizen', 'employee', 'department_manager'])(
    '403 when non-admin (%s) attempts to change a role',
    async (callerRole) => {
      const { updates } = mockRoleChange({ callerRole });
      const res = await patchRole(TARGET, { role: 'department_manager' });
      expect(res.status).toBe(403);
      expect(updates).toHaveLength(0);
    },
  );

  // Self role change blocked
  it('400 when admin attempts to change their own role', async () => {
    const { updates } = mockRoleChange({ callerRole: 'admin', targetRole: 'admin', targetDept: null });
    const res = await patchRole(CALLER, { role: 'department_manager' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CANNOT_CHANGE_OWN_ROLE');
    expect(updates).toHaveLength(0);
  });

  // Department validation & immutability during promotion
  it('400 when promoting an employee without an assigned department', async () => {
    const { updates } = mockRoleChange({ callerRole: 'admin', targetRole: 'employee', targetDept: null });
    const res = await patchRole(TARGET, { role: 'department_manager' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DEPARTMENT');
    expect(updates).toHaveLength(0);
  });

  it('400 when attempting to change the employee department during promotion', async () => {
    const { updates } = mockRoleChange({ callerRole: 'admin', targetRole: 'employee', targetDept: DEPT });
    const res = await patchRole(TARGET, { role: 'department_manager', department_id: NEW_DEPT });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DEPARTMENT');
    expect(updates).toHaveLength(0);
  });

  it('400 when employee assigned department does not exist', async () => {
    const { updates } = mockRoleChange({
      callerRole: 'admin',
      targetRole: 'employee',
      targetDept: DEPT,
      deptExists: false,
    });
    const res = await patchRole(TARGET, { role: 'department_manager' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DEPARTMENT');
    expect(updates).toHaveLength(0);
  });

  // Non-existent / unapproved role
  it.each(['superadmin', 'authority', 'moderator', ''])(
    '400 when requesting invalid role "%s"',
    async (badRole) => {
      mockRoleChange({ callerRole: 'admin' });
      const res = await patchRole(TARGET, { role: badRole });
      expect(res.status).toBe(400);
    },
  );

  // Non-existent target user
  it('404 when target user does not exist', async () => {
    mockRoleChange({ callerRole: 'admin', targetExists: false });
    const res = await patchRole(TARGET, { role: 'department_manager' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  // Active work orders DB guard & concurrent conflict
  it('409 when DB trigger blocks promotion due to active assigned work orders', async () => {
    mockRoleChange({
      callerRole: 'admin',
      targetRole: 'employee',
      targetDept: DEPT,
      activeWorkOrderError: true,
    });
    const res = await patchRole(TARGET, { role: 'department_manager' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ACTIVE_WORK_ORDERS_CONFLICT');
  });

  it('409 when user role or department changes concurrently during promotion', async () => {
    mockRoleChange({
      callerRole: 'admin',
      targetRole: 'employee',
      targetDept: DEPT,
      concurrentConflict: true,
    });
    const res = await patchRole(TARGET, { role: 'department_manager' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ROLE_CHANGE_CONFLICT');
  });
});

describe('PATCH /v1/auth/users/:id/status', () => {
  const CALLER = '33333333-3333-4333-8333-333333333333';
  const CITIZEN = '55555555-5555-4555-8555-555555555555';

  const patchStatus = (id = CITIZEN, body: unknown = { is_active: false }) =>
    request(app)
      .patch(`/v1/auth/users/${id}/status`)
      .set('Authorization', 'Bearer t')
      .send(body as object);

  function mockStatusEnv(opts: {
    callerRole: string;
    targetExists?: boolean;
    targetRole?: string;
    targetActive?: boolean;
    concurrentConflict?: boolean;
  }) {
    const updates: Record<string, unknown>[] = [];
    const tablesTouched: string[] = [];
    let currentActive = opts.targetActive ?? true;
    const targetRole = opts.targetRole ?? 'citizen';

    const supabase = {
      auth: {
        getUser: vi.fn((token: string) => {
          if (token === 'citizen-token') {
            return Promise.resolve({
              data: { user: { id: CITIZEN, email: 'citizen@example.com' } },
              error: null,
            });
          }
          return Promise.resolve({
            data: { user: { id: CALLER, email: 'admin@example.com' } },
            error: null,
          });
        }),
      },
      from: vi.fn((table: string) => {
        tablesTouched.push(table);
        if (table === 'notifications') {
          const b: Record<string, unknown> = {};
          b.select = vi.fn().mockReturnValue(b);
          b.eq = vi.fn().mockReturnValue(b);
          b.order = vi.fn().mockReturnValue(b);
          b.range = vi.fn().mockResolvedValue({ data: [], error: null });
          return b;
        }
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn((_col: string, val: string) => {
              if (val === CALLER) {
                return {
                  maybeSingle: vi.fn().mockResolvedValue({
                    data: {
                      id: CALLER,
                      role: opts.callerRole,
                      department_id: null,
                      full_name: 'Admin User',
                      is_active: true,
                    },
                    error: null,
                  }),
                };
              }
              return {
                maybeSingle: vi.fn().mockResolvedValue({
                  data:
                    opts.targetExists === false
                      ? null
                      : {
                          id: val,
                          role: targetRole,
                          department_id: null,
                          full_name: 'Citizen User',
                          is_active: currentActive,
                        },
                  error: null,
                }),
              };
            }),
          }),
          update: vi.fn((payload: Record<string, unknown>) => {
            updates.push(payload);
            if (typeof payload.is_active === 'boolean' && !opts.concurrentConflict) {
              currentActive = payload.is_active;
            }
            return {
              eq: vi.fn().mockReturnValue({
                eq: vi.fn().mockReturnValue({
                  select: vi.fn().mockReturnValue({
                    maybeSingle: vi.fn().mockResolvedValue(
                      opts.concurrentConflict
                        ? { data: null, error: null }
                        : {
                            data: {
                              id: CITIZEN,
                              is_active: currentActive,
                            },
                            error: null,
                          },
                    ),
                  }),
                }),
              }),
            };
          }),
        };
      }),
    };

    vi.spyOn(clientModule, 'getSupabaseAdmin').mockReturnValue(
      supabase as unknown as import('@supabase/supabase-js').SupabaseClient,
    );
    return { updates, tablesTouched };
  }

  // 1. Admin can deactivate a citizen
  it('200 when admin deactivates an active citizen (updates only is_active)', async () => {
    const { updates, tablesTouched } = mockStatusEnv({ callerRole: 'admin', targetRole: 'citizen', targetActive: true });
    const res = await patchStatus(CITIZEN, { is_active: false });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: { id: CITIZEN, is_active: false } });
    expect(updates).toEqual([{ is_active: false }]);
    // 13. Reports and Work Orders remain untouched
    expect(tablesTouched).not.toContain('reports');
    expect(tablesTouched).not.toContain('work_orders');
    expect(tablesTouched).not.toContain('work_order_evidence');
  });

  // 2. Admin can reactivate a citizen
  it('200 when admin reactivates an inactive citizen (updates only is_active)', async () => {
    const { updates, tablesTouched } = mockStatusEnv({ callerRole: 'admin', targetRole: 'citizen', targetActive: false });
    const res = await patchStatus(CITIZEN, { is_active: true });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: { id: CITIZEN, is_active: true } });
    expect(updates).toEqual([{ is_active: true }]);
    expect(tablesTouched).not.toContain('reports');
    expect(tablesTouched).not.toContain('work_orders');
  });

  // 3. Non-admin cannot deactivate a citizen
  it.each(['citizen', 'employee', 'department_manager'])(
    '403 when non-admin (%s) attempts to change citizen status',
    async (callerRole) => {
      const { updates } = mockStatusEnv({ callerRole, targetRole: 'citizen', targetActive: true });
      const res = await patchStatus(CITIZEN, { is_active: false });
      expect(res.status).toBe(403);
      expect(updates).toHaveLength(0);
    },
  );

  // 4. Unauthenticated requests are rejected
  it('401 without an authentication token', async () => {
    const res = await request(app).patch(`/v1/auth/users/${CITIZEN}/status`).send({ is_active: false });
    expect(res.status).toBe(401);
  });

  // 5. Invalid is_active values return 400
  it.each([
    { is_active: 'false' },
    { is_active: 0 },
    { is_active: null },
    {},
  ])('400 when is_active payload is invalid: %j', async (body) => {
    const { updates } = mockStatusEnv({ callerRole: 'admin' });
    const res = await patchStatus(CITIZEN, body);
    expect(res.status).toBe(400);
    expect(updates).toHaveLength(0);
  });

  // 6. Invalid user IDs are rejected
  it('400 when target user ID is not a valid UUID', async () => {
    const { updates } = mockStatusEnv({ callerRole: 'admin' });
    const res = await patchStatus('not-a-valid-uuid', { is_active: false });
    expect(res.status).toBe(400);
    expect(updates).toHaveLength(0);
  });

  // 7. Nonexistent users return 404
  it('404 when target user does not exist', async () => {
    const { updates } = mockStatusEnv({ callerRole: 'admin', targetExists: false });
    const res = await patchStatus(CITIZEN, { is_active: false });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(updates).toHaveLength(0);
  });

  // 8. Non-citizen accounts are rejected
  it.each(['employee', 'department_manager', 'admin'])(
    '403 CITIZEN_ONLY_OPERATION when attempting to change status of a %s account',
    async (targetRole) => {
      const { updates } = mockStatusEnv({ callerRole: 'admin', targetRole, targetActive: true });
      const res = await patchStatus(CITIZEN, { is_active: false });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('CITIZEN_ONLY_OPERATION');
      expect(updates).toHaveLength(0);
    },
  );

  // 9. Admin cannot deactivate their own account
  it('400 CANNOT_DEACTIVATE_SELF when admin attempts to deactivate their own account', async () => {
    const { updates } = mockStatusEnv({ callerRole: 'admin', targetRole: 'admin', targetActive: true });
    const res = await patchStatus(CALLER, { is_active: false });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CANNOT_DEACTIVATE_SELF');
    expect(updates).toHaveLength(0);
  });

  // 10. Repeating the same status request is handled safely and idempotently
  it('200 idempotently without unnecessary DB write when status already matches', async () => {
    const { updates } = mockStatusEnv({ callerRole: 'admin', targetRole: 'citizen', targetActive: false });
    const res = await patchStatus(CITIZEN, { is_active: false });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: { id: CITIZEN, is_active: false } });
    expect(updates).toHaveLength(0);
  });

  // 11 & 12. Deactivated citizen receives 403 ACCOUNT_INACTIVE on subsequent requests,
  // and reactivated citizen can authenticate again.
  it('blocks deactivated citizen with 403 ACCOUNT_INACTIVE and restores access after reactivation', async () => {
    const { tablesTouched } = mockStatusEnv({ callerRole: 'admin', targetRole: 'citizen', targetActive: true });

    // Deactivate citizen
    const deactivateRes = await patchStatus(CITIZEN, { is_active: false });
    expect(deactivateRes.status).toBe(200);

    // Subsequent authenticated request with citizen's existing token is blocked
    const blockedRes = await request(app)
      .get('/v1/notifications')
      .set('Authorization', 'Bearer citizen-token');
    expect(blockedRes.status).toBe(403);
    expect(blockedRes.body.error.code).toBe('ACCOUNT_INACTIVE');

    // Reactivate citizen
    const reactivateRes = await patchStatus(CITIZEN, { is_active: true });
    expect(reactivateRes.status).toBe(200);

    // Subsequent authenticated request succeeds again
    const restoredRes = await request(app)
      .get('/v1/notifications')
      .set('Authorization', 'Bearer citizen-token');
    expect(restoredRes.status).toBe(200);

    // Reports and work orders never touched across the full deactivate -> reactivate cycle
    expect(tablesTouched).not.toContain('reports');
    expect(tablesTouched).not.toContain('work_orders');
  });
});
