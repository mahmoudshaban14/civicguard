import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import * as clientModule from '../src/db/client.js';

const DEPT_A = '10000000-0000-4000-8000-000000000001';
const DEPT_B = '20000000-0000-4000-8000-000000000002';
const MGR_A = '40000000-0000-4000-8000-000000000001';
const ADMIN = '50000000-0000-4000-8000-000000000001';
const CITIZEN = '60000000-0000-4000-8000-000000000001';
const EMP_A = '30000000-0000-4000-8000-000000000001';

interface Opts {
  callerId: string;
  role: string;
  dept: string | null;
}

/** Mocks the admin client; returns the filters and range applied to the assignees query. */
function setup(o: Opts) {
  const eqCalls: [string, unknown][] = [];
  const ranges: [number, number][] = [];
  const row = {
    id: EMP_A,
    full_name: 'Emp A',
    display_name: 'Emp',
    email: 'e@x.test',
    role: 'employee',
    department_id: DEPT_A,
    is_active: true,
  };
  const profileSelf = { id: o.callerId, role: o.role, department_id: o.dept, full_name: 'X', is_active: true };

  vi.spyOn(clientModule, 'getSupabaseAdmin').mockReturnValue({
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: o.callerId } }, error: null }) },
    from: vi.fn(() => {
      const b: Record<string, unknown> = {};
      let isSelfLookup = true;
      b.select = vi.fn((_cols: string, opts?: { count?: string }) => {
        if (opts?.count) isSelfLookup = false;
        return b;
      });
      b.eq = vi.fn((col: string, val: unknown) => {
        if (col !== 'id') isSelfLookup = false;
        if (!isSelfLookup) eqCalls.push([col, val]);
        return b;
      });
      b.order = vi.fn().mockReturnValue(b);
      b.range = vi.fn((from: number, to: number) => {
        ranges.push([from, to]);
        return b;
      });
      b.maybeSingle = vi.fn().mockResolvedValue({ data: profileSelf, error: null });
      b.then = (resolve: (v: unknown) => void) => resolve({ data: [row], error: null, count: 1 });
      return b;
    }),
  } as unknown as import('@supabase/supabase-js').SupabaseClient);

  return { eqCalls, ranges };
}

const get = (qs = '') => request(app).get(`/v1/work-orders/assignees${qs}`).set('Authorization', 'Bearer t');

afterEach(() => vi.restoreAllMocks());

describe('GET /v1/work-orders/assignees', () => {
  it('department manager gets active employees of their own department only', async () => {
    const { eqCalls } = setup({ callerId: MGR_A, role: 'department_manager', dept: DEPT_A });
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.body.assignees).toHaveLength(1);
    expect(res.body.total).toBe(1);
    expect(eqCalls).toContainEqual(['role', 'employee']);
    expect(eqCalls).toContainEqual(['is_active', true]);
    expect(eqCalls).toContainEqual(['department_id', DEPT_A]);
  });

  it('ignores a department_id sent by a department manager', async () => {
    const { eqCalls } = setup({ callerId: MGR_A, role: 'department_manager', dept: DEPT_A });
    const res = await get(`?department_id=${DEPT_B}`);
    expect(res.status).toBe(200);
    expect(eqCalls).toContainEqual(['department_id', DEPT_A]);
    expect(eqCalls).not.toContainEqual(['department_id', DEPT_B]);
  });

  it('rejects a department manager without a department', async () => {
    setup({ callerId: MGR_A, role: 'department_manager', dept: null });
    const res = await get();
    expect(res.status).toBe(403);
  });

  it('admin sees all departments by default and can filter by department_id', async () => {
    const all = setup({ callerId: ADMIN, role: 'admin', dept: null });
    expect((await get()).status).toBe(200);
    expect(all.eqCalls.some(([c]) => c === 'department_id')).toBe(false);
    vi.restoreAllMocks();

    const filtered = setup({ callerId: ADMIN, role: 'admin', dept: null });
    expect((await get(`?department_id=${DEPT_B}`)).status).toBe(200);
    expect(filtered.eqCalls).toContainEqual(['department_id', DEPT_B]);
  });

  it.each([
    ['employee', EMP_A, DEPT_A],
    ['citizen', CITIZEN, null],
  ])('denies %s', async (role, id, dept) => {
    setup({ callerId: id, role, dept });
    const res = await get();
    expect(res.status).toBe(403);
  });

  it('paginates with limit and offset', async () => {
    const { ranges } = setup({ callerId: MGR_A, role: 'department_manager', dept: DEPT_A });
    const res = await get('?limit=10&offset=20');
    expect(res.status).toBe(200);
    expect(res.body.limit).toBe(10);
    expect(res.body.offset).toBe(20);
    expect(ranges).toContainEqual([20, 29]);
  });

  it('rejects an invalid limit', async () => {
    setup({ callerId: MGR_A, role: 'department_manager', dept: DEPT_A });
    expect((await get('?limit=1000')).status).toBe(400);
  });
});
