import { createClient } from '@supabase/supabase-js';
import { config } from '../../config.js';
import { getSupabaseAdmin } from '../../db/client.js';
import { AppError } from '../../middleware/error-handler.js';
import { toWesternDigits } from '../../utils/digits.js';
import type { LoginInput } from './schema.js';

type NormalizedIdentifier =
  | { kind: 'email'; value: string }
  | { kind: 'national_id'; value: string }
  | { kind: 'phone_number'; value: string }
  | { kind: 'invalid'; value: '' };

export function normalizeLoginIdentifier(input: string): NormalizedIdentifier {
  const trimmed = input.trim();
  if (trimmed.includes('@')) {
    return { kind: 'email', value: trimmed.toLowerCase() };
  }

  const ascii = toWesternDigits(trimmed);
  if (!/^[+\d\s().-]+$/.test(ascii)) {
    return { kind: 'invalid', value: '' };
  }

  const digits = ascii.replace(/\D/g, '');

  // Check international Egyptian phone format first.
  if (/^00201[0125]\d{8}$/.test(digits)) {
    return { kind: 'phone_number', value: `+${digits.slice(2)}` };
  }

  if (/^201[0125]\d{8}$/.test(digits)) {
    return { kind: 'phone_number', value: `+${digits}` };
  }

  if (/^01[0125]\d{8}$/.test(digits)) {
    return { kind: 'phone_number', value: `+2${digits}` };
  }

  // Check National ID after phone formats.
  if (/^\d{14}$/.test(digits)) {
    return { kind: 'national_id', value: digits };
  }

  return { kind: 'invalid', value: '' };
}

async function resolveEmail(identifier: NormalizedIdentifier): Promise<string | null> {
  if (identifier.kind === 'email') return identifier.value;
  if (identifier.kind === 'invalid') return null;

  const column = identifier.kind === 'national_id' ? 'national_id' : 'phone_number';
  const { data, error } = await getSupabaseAdmin()
    .from('profiles')
    .select('email')
    .eq(column, identifier.value)
    .maybeSingle();

  if (error) {
    // Do not expose database details to the client.
    throw new AppError(503, 'AUTH_UNAVAILABLE', 'Unable to sign in right now. Please try again.');
  }

  const email = data?.email;
  return typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : null;
}

export async function loginWithIdentifier(input: LoginInput) {
  const identifier = normalizeLoginIdentifier(input.identifier);
  const email = await resolveEmail(identifier);

  // Use the public/anon key for password authentication. The service-role
  // client is used only for the restricted server-side identifier lookup.
  if (!email) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid identifier or password.');
  }

  const authClient = createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });

  const { data, error } = await authClient.auth.signInWithPassword({
    email,
    password: input.password,
  });

  if (error || !data.session) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid identifier or password.');
  }

  return { session: data.session };
}


export async function createManagedUser(input: import('./schema.js').CreateUserInput) {
  const supabase = getSupabaseAdmin();

  // Staff accounts must belong to an existing department (checked before any account exists).
  if (input.role !== 'admin') {
    const { data: department, error: departmentError } = await supabase
      .from('departments')
      .select('id')
      .eq('id', input.department_id as string)
      .maybeSingle();
    if (departmentError) {
      throw new AppError(503, 'DEPARTMENT_LOOKUP_FAILED', 'Unable to verify the department right now.');
    }
    if (!department) {
      throw new AppError(400, 'INVALID_DEPARTMENT', 'The selected department does not exist.');
    }
  }

  const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: {
      full_name: input.full_name,
    },
  });

  if (createError || !created.user) {
    const message = createError?.message ?? '';
    if (/already registered|already exists|duplicate/i.test(message)) {
      throw new AppError(409, 'USER_ALREADY_EXISTS', 'An account with this email already exists.');
    }
    throw new AppError(400, 'USER_CREATION_FAILED', 'Unable to create this user account.');
  }

  // The database trigger creates the initial profile. Update that row rather
  // than inserting another profile for the same auth user.
  const { error: profileError } = await supabase
    .from('profiles')
    .update({
      email: input.email,
      full_name: input.full_name,
      display_name: input.full_name,
      role: input.role,
      department_id: input.role === 'admin' ? null : input.department_id,
      national_id: input.national_id,
    })
    .eq('id', created.user.id);

  if (profileError) {
    // Remove the Auth account if its profile update failed.
    await supabase.auth.admin.deleteUser(created.user.id);

    if (
      profileError.code === '23505' ||
      /national_id/i.test(profileError.message)
    ) {
      throw new AppError(
        409,
        'NATIONAL_ID_ALREADY_EXISTS',
        'This national ID is already registered.'
      );
    }

    throw new AppError(
      500,
      'PROFILE_CREATION_FAILED',
      'The user profile could not be configured.'
    );
  }

  return {
    user: {
      id: created.user.id,
      email: input.email,
      full_name: input.full_name,
      role: input.role,
      department_id: input.role === 'admin' ? null : (input.department_id ?? null),
    },
  };
}

export async function promoteUser(targetUserId: string, _input: import('./schema.js').PromoteUserInput) {
  const supabase = getSupabaseAdmin();

  const { data: profile, error: fetchError } = await supabase
    .from('profiles')
    .select('id, role, department_id, email, full_name')
    .eq('id', targetUserId)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`Failed to fetch user profile: ${fetchError.message}`);
  }

  if (!profile) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  if (profile.role !== 'employee') {
    throw new AppError(
      400,
      'INVALID_PROMOTION',
      `Only employees can be promoted to department managers (current role: '${profile.role}')`,
    );
  }

  if (!profile.department_id) {
    throw new AppError(
      400,
      'INVALID_PROMOTION',
      'Cannot promote an employee without an assigned department',
    );
  }

  // Blocker 4: Conditional update requiring target still has role 'employee' and the expected department_id.
  const { data: updated, error: updateError } = await supabase
    .from('profiles')
    .update({
      role: 'department_manager',
      updated_at: new Date().toISOString(),
    })
    .eq('id', targetUserId)
    .eq('role', 'employee')
    .eq('department_id', profile.department_id)
    .select('id, email, full_name, role, department_id')
    .maybeSingle();

  if (updateError) {
    throw new Error(`Failed to promote user: ${updateError.message}`);
  }

  // Detect zero updated rows (concurrent change of role or department) and return a conflict.
  if (!updated) {
    throw new AppError(
      409,
      'PROMOTION_CONFLICT',
      'User role or department changed concurrently during promotion',
    );
  }

  return { user: updated };
}

export async function updateManagedUser(
  actorUserId: string,
  targetUserId: string,
  input: import('./schema.js').UpdateUserInput,
) {
  const supabase = getSupabaseAdmin();

  if (input.is_active === false && actorUserId === targetUserId) {
    throw new AppError(
      400,
      'CANNOT_DEACTIVATE_SELF',
      'Administrators cannot deactivate their own account.',
    );
  }

  const { data: profile, error: fetchError } = await supabase
    .from('profiles')
    .select('id, role, department_id, email, full_name, display_name, is_active')
    .eq('id', targetUserId)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`Failed to fetch user profile: ${fetchError.message}`);
  }

  if (!profile) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  if (input.department_id !== undefined) {
    if (profile.role === 'admin' && input.department_id !== null) {
      throw new AppError(
        400,
        'INVALID_DEPARTMENT',
        'Admin accounts cannot be assigned to a department.',
      );
    }

    if (profile.role === 'citizen' && input.department_id !== null) {
      throw new AppError(
        400,
        'INVALID_DEPARTMENT',
        'Citizen accounts cannot be assigned to a department.',
      );
    }

    if (profile.role === 'department_manager' && input.department_id === null) {
      throw new AppError(
        400,
        'INVALID_DEPARTMENT',
        'Department managers must remain assigned to a department.',
      );
    }

    if (input.department_id !== null) {
      const { data: department, error: deptError } = await supabase
        .from('departments')
        .select('id')
        .eq('id', input.department_id)
        .maybeSingle();

      if (deptError) {
        throw new AppError(
          503,
          'DEPARTMENT_LOOKUP_FAILED',
          'Unable to verify the department right now.',
        );
      }

      if (!department) {
        throw new AppError(400, 'INVALID_DEPARTMENT', 'The selected department does not exist.');
      }
    }
  }

  const updatePayload: Record<string, unknown> = {};
  if (input.display_name !== undefined) updatePayload.display_name = input.display_name;
  if (input.full_name !== undefined) updatePayload.full_name = input.full_name;
  if (input.department_id !== undefined) updatePayload.department_id = input.department_id;
  if (input.is_active !== undefined) updatePayload.is_active = input.is_active;

  const { data: updated, error: updateError } = await supabase
    .from('profiles')
    .update(updatePayload)
    .eq('id', targetUserId)
    .select(
      'id, role, full_name, display_name, email, national_id, phone_number, department_id, is_active, created_at',
    )
    .maybeSingle();

  if (updateError) {
    if (/active work orders are assigned/i.test(updateError.message)) {
      throw new AppError(
        409,
        'ACTIVE_WORK_ORDERS_CONFLICT',
        updateError.message,
      );
    }
    throw new Error(`Failed to update user profile: ${updateError.message}`);
  }

  if (!updated) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  return { user: updated };
}

export async function updateUserRole(
  actorUserId: string,
  targetUserId: string,
  input: import('./schema.js').UpdateUserRoleInput,
) {
  if (actorUserId === targetUserId) {
    throw new AppError(
      400,
      'CANNOT_CHANGE_OWN_ROLE',
      'Administrators cannot change their own role.',
    );
  }

  const supabase = getSupabaseAdmin();

  const { data: profile, error: fetchError } = await supabase
    .from('profiles')
    .select(
      'id, role, department_id, email, full_name, display_name, national_id, phone_number, is_active, created_at',
    )
    .eq('id', targetUserId)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`Failed to fetch user profile: ${fetchError.message}`);
  }

  if (!profile) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  // Resolve target department_id according to role rules before making any DB write.
  let resolvedDepartmentId: string | null;

  if (input.role === 'admin' || input.role === 'citizen') {
    if (input.department_id !== undefined && input.department_id !== null) {
      throw new AppError(
        400,
        'INVALID_DEPARTMENT',
        `${input.role === 'admin' ? 'Admin' : 'Citizen'} accounts cannot be assigned to a department.`,
      );
    }
    resolvedDepartmentId = null;
  } else if (input.role === 'department_manager') {
    resolvedDepartmentId =
      input.department_id !== undefined ? input.department_id : (profile.department_id ?? null);
    if (!resolvedDepartmentId) {
      throw new AppError(
        400,
        'INVALID_DEPARTMENT',
        'A valid department_id is required to assign the department_manager role.',
      );
    }
  } else {
    // employee: preserve existing department_id unless explicitly updated
    resolvedDepartmentId =
      input.department_id !== undefined ? input.department_id : (profile.department_id ?? null);
  }

  // Verify department existence when assigning department_manager or changing to a non-null department.
  const shouldVerifyDepartment =
    resolvedDepartmentId !== null &&
    (input.role === 'department_manager' || input.department_id !== undefined);

  if (shouldVerifyDepartment) {
    const { data: department, error: deptError } = await supabase
      .from('departments')
      .select('id')
      .eq('id', resolvedDepartmentId)
      .maybeSingle();

    if (deptError) {
      throw new AppError(
        503,
        'DEPARTMENT_LOOKUP_FAILED',
        'Unable to verify the department right now.',
      );
    }

    if (!department) {
      throw new AppError(400, 'INVALID_DEPARTMENT', 'The selected department does not exist.');
    }
  }

  // Protect against demoting the last active administrator.
  if (profile.role === 'admin' && input.role !== 'admin' && profile.is_active !== false) {
    const { count, error: countError } = await supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'admin')
      .eq('is_active', true);

    if (countError) {
      throw new Error(`Failed to count active administrators: ${countError.message}`);
    }

    if ((count ?? 0) <= 1) {
      throw new AppError(
        409,
        'LAST_ADMIN_PROTECTED',
        'Cannot demote the last active administrator in the system.',
      );
    }
  }

  // No-op when role and department are already identical.
  if (profile.role === input.role && (profile.department_id ?? null) === resolvedDepartmentId) {
    return {
      user: profile,
      previous_role: profile.role,
    };
  }

  // Optimistic concurrency check on current role.
  const { data: updated, error: updateError } = await supabase
    .from('profiles')
    .update({
      role: input.role,
      department_id: resolvedDepartmentId,
    })
    .eq('id', targetUserId)
    .eq('role', profile.role)
    .select(
      'id, role, full_name, display_name, email, national_id, phone_number, department_id, is_active, created_at',
    )
    .maybeSingle();

  if (updateError) {
    if (/active work orders are assigned/i.test(updateError.message)) {
      throw new AppError(409, 'ACTIVE_WORK_ORDERS_CONFLICT', updateError.message);
    }
    throw new Error(`Failed to update user role: ${updateError.message}`);
  }

  if (!updated) {
    throw new AppError(
      409,
      'ROLE_CHANGE_CONFLICT',
      'User role changed concurrently; please retry.',
    );
  }

  return {
    user: updated,
    previous_role: profile.role,
  };
}
