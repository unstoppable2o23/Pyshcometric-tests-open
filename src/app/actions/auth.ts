'use server';

/**
 * Unified platform sign-in for every role.
 *
 * The password verifier is shared; the role only decides which dashboard the
 * client navigates to. A Server Action is reachable by direct POST, so the role
 * is read from the database result rather than trusted from the form.
 */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { signInStaff, AuthFailure } from '@/server/auth/teacher-auth';
import { setSessionCookie, clearSessionCookie } from '@/server/auth/session';
import { dashboardForRole } from '@/lib/domain/roles';
import type { UserRole } from '@/lib/domain/types';
import { rateLimit } from '@/server/security/rate-limit';

export interface ActionResult<T> {
  ok: boolean;
  error?: string;
  data?: T;
}

const credentials = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
});

export async function signInAction(input: {
  email: string;
  password: string;
}): Promise<ActionResult<{ role: UserRole; destination: string }>> {
  const parsed = credentials.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: 'Enter your email address and password.' };
  }

  const limiter = rateLimit(`platform-signin:${parsed.data.email.toLowerCase()}`, 20);
  if (!limiter.allowed) {
    return { ok: false, error: 'Too many sign-in attempts. Wait a minute and try again.' };
  }

  try {
    const { userId, role } = await signInStaff(parsed.data.email, parsed.data.password);
    await setSessionCookie(userId);
    revalidatePath('/', 'layout');
    return { ok: true, data: { role, destination: dashboardForRole(role) } };
  } catch (err) {
    if (err instanceof AuthFailure) return { ok: false, error: err.message };
    return { ok: false, error: 'Could not sign in. Please try again.' };
  }
}

export async function signOutAction(): Promise<ActionResult<null>> {
  await clearSessionCookie();
  revalidatePath('/', 'layout');
  return { ok: true, data: null };
}
