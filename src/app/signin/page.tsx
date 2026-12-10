import Link from 'next/link';
import { redirect } from 'next/navigation';
import { resolveActor } from '@/server/dal/actor';
import { dashboardForRole } from '@/lib/domain/roles';
import { PlatformSignInForm } from './signin-form';

export const metadata = { title: 'Sign in' };
export const dynamic = 'force-dynamic';

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const actor = await resolveActor();
  if (actor.ok) redirect(dashboardForRole(actor.actor.role));

  const { next } = await searchParams;

  return (
    <main className="mx-auto max-w-md px-5 py-14">
      <Link href="/" className="text-sm font-medium text-royal hover:underline">
        &larr; Home
      </Link>
      <h1 className="mt-4 text-2xl font-semibold text-navy">Sign in</h1>
      <p className="mt-1 text-sm text-slate-600">
        One sign-in for students, parents, counsellors, teachers and administrators. You will land on
        the dashboard for your role.
        {next ? ' After signing in you will return to the page you asked for.' : ''}
      </p>

      <div className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <PlatformSignInForm next={next} />
      </div>

      <p className="mt-6 text-xs text-slate-500">
        Students normally open the secure assessment link issued by their school; signing in is only
        needed to return to a dashboard later. Staff accounts are provisioned by an administrator.
      </p>
    </main>
  );
}
