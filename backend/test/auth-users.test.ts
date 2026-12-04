import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import * as clientModule from '../src/db/client.js';
import { createUserSchema } from '../src/modules/auth/schema.js';

const DEPT = '11111111-1111-4111-8111-111111111111';
const base = { full_name: 'Test User', email: 'Staff@Example.com', password: 'a-long-password-1', national_id: '29901011234567' };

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
  ])('rejects %s', (_n, body) => {
    expect(createUserSchema.safeParse(body).success).toBe(false);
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
    activeAdminCount?: number;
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
          select: vi.fn((_cols?: string, selectOpts?: { count?: string; head?: boolean }) => {
            if (selectOpts?.head) {
              return {
                eq: vi.fn().mockReturnValue({
                  eq: vi.fn().mockResolvedValue({
                    count: opts.activeAdminCount ?? 2,
                    error: null,
                  }),
                }),
              };
            }
            return {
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
            };
          }),
          update: vi.fn((payload: Record<string, unknown>) => {
            updates.push(payload);
            return {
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
                                department_id: payload.department_id,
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

  // 1. Employee -> Department Manager
  it('200 when admin changes employee to department_manager and preserves department_id', async () => {
    const { updates } = mockRoleChange({ callerRole: 'admin', targetRole: 'employee', targetDept: DEPT });
    const res = await patchRole(TARGET, { role: 'department_manager' });
    expect(res.status).toBe(200);
    expect(updates[0]).toEqual({ role: 'department_manager', department_id: DEPT });
    expect(res.body.user).toMatchObject({ id: TARGET, role: 'department_manager', department_id: DEPT });
  });

  // 2. Department Manager -> Employee (preserves department)
  it('200 when admin demotes department_manager to employee without losing department_id', async () => {
    const { updates } = mockRoleChange({ callerRole: 'admin', targetRole: 'department_manager', targetDept: DEPT });
    const res = await patchRole(TARGET, { role: 'employee' });
    expect(res.status).toBe(200);
    expect(updates[0]).toEqual({ role: 'employee', department_id: DEPT });
    expect(res.body.user).toMatchObject({ id: TARGET, role: 'employee', department_id: DEPT });
  });

  // 3. Employee -> Admin (clears department)
  it('200 when admin promotes employee to admin and clears department_id', async () => {
    const { updates } = mockRoleChange({ callerRole: 'admin', targetRole: 'employee', targetDept: DEPT });
    const res = await patchRole(TARGET, { role: 'admin' });
    expect(res.status).toBe(200);
    expect(updates[0]).toEqual({ role: 'admin', department_id: null });
    expect(res.body.user).toMatchObject({ id: TARGET, role: 'admin', department_id: null });
  });

  // 4a. Admin -> Employee when another active admin exists
  it('200 when admin demotes another admin to employee if another active admin exists', async () => {
    const { updates } = mockRoleChange({
      callerRole: 'admin',
      targetRole: 'admin',
      targetDept: null,
      activeAdminCount: 2,
    });
    const res = await patchRole(TARGET, { role: 'employee', department_id: NEW_DEPT });
    expect(res.status).toBe(200);
    expect(updates[0]).toEqual({ role: 'employee', department_id: NEW_DEPT });
    expect(res.body.user).toMatchObject({ id: TARGET, role: 'employee', department_id: NEW_DEPT });
  });

  // 4b. Last active admin protection
  it('409 when attempting to demote the last active admin', async () => {
    const { updates } = mockRoleChange({
      callerRole: 'admin',
      targetRole: 'admin',
      targetDept: null,
      activeAdminCount: 1,
    });
    const res = await patchRole(TARGET, { role: 'employee', department_id: NEW_DEPT });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('LAST_ADMIN_PROTECTED');
    expect(updates).toHaveLength(0);
  });

  // 5. Citizen -> Employee
  it('200 when admin changes citizen to employee with a department_id', async () => {
    const { updates } = mockRoleChange({ callerRole: 'admin', targetRole: 'citizen', targetDept: null });
    const res = await patchRole(TARGET, { role: 'employee', department_id: NEW_DEPT });
    expect(res.status).toBe(200);
    expect(updates[0]).toEqual({ role: 'employee', department_id: NEW_DEPT });
    expect(res.body.user).toMatchObject({ id: TARGET, role: 'employee', department_id: NEW_DEPT });
  });

  // 6. Unauthorized / non-admin caller
  it('401 without an authentication token', async () => {
    const res = await request(app).patch(`/v1/auth/users/${TARGET}/role`).send({ role: 'employee' });
    expect(res.status).toBe(401);
  });

  it.each(['citizen', 'employee', 'department_manager'])(
    '403 when non-admin (%s) attempts to change a role',
    async (callerRole) => {
      const { updates } = mockRoleChange({ callerRole });
      const res = await patchRole(TARGET, { role: 'admin' });
      expect(res.status).toBe(403);
      expect(updates).toHaveLength(0);
    },
  );

  // 7. Self role change blocked
  it('400 when admin attempts to change their own role', async () => {
    const { updates } = mockRoleChange({ callerRole: 'admin', targetRole: 'admin', targetDept: null });
    const res = await patchRole(CALLER, { role: 'employee' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('CANNOT_CHANGE_OWN_ROLE');
    expect(updates).toHaveLength(0);
  });

  // 8. Department Manager without valid department_id
  it('400 when assigning department_manager without a department_id', async () => {
    const { updates } = mockRoleChange({ callerRole: 'admin', targetRole: 'citizen', targetDept: null });
    const res = await patchRole(TARGET, { role: 'department_manager' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DEPARTMENT');
    expect(updates).toHaveLength(0);
  });

  it('400 when assigning department_manager with a non-existent department_id', async () => {
    const { updates } = mockRoleChange({
      callerRole: 'admin',
      targetRole: 'employee',
      targetDept: DEPT,
      deptExists: false,
    });
    const res = await patchRole(TARGET, { role: 'department_manager', department_id: NEW_DEPT });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_DEPARTMENT');
    expect(updates).toHaveLength(0);
  });

  // 9. Non-existent / unapproved role
  it.each(['superadmin', 'authority', 'moderator', ''])(
    '400 when requesting invalid role "%s"',
    async (badRole) => {
      mockRoleChange({ callerRole: 'admin' });
      const res = await patchRole(TARGET, { role: badRole });
      expect(res.status).toBe(400);
    },
  );

  // 10. Non-existent target user
  it('404 when target user does not exist', async () => {
    mockRoleChange({ callerRole: 'admin', targetExists: false });
    const res = await patchRole(TARGET, { role: 'employee' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  // 11. Legacy authority profile migration
  it('200 when migrating a legacy authority account to employee while preserving department_id', async () => {
    const { updates } = mockRoleChange({ callerRole: 'admin', targetRole: 'authority', targetDept: DEPT });
    const res = await patchRole(TARGET, { role: 'employee' });
    expect(res.status).toBe(200);
    expect(updates[0]).toEqual({ role: 'employee', department_id: DEPT });
    expect(res.body.user).toMatchObject({ id: TARGET, role: 'employee', department_id: DEPT });
  });

  // 12. Active work orders DB guard & concurrent conflict
  it('409 when DB trigger blocks role change due to active assigned work orders', async () => {
    mockRoleChange({
      callerRole: 'admin',
      targetRole: 'employee',
      targetDept: DEPT,
      activeWorkOrderError: true,
    });
    const res = await patchRole(TARGET, { role: 'citizen' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('ACTIVE_WORK_ORDERS_CONFLICT');
  });

  it('409 when user role changes concurrently during update', async () => {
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
