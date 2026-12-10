import Link from 'next/link';
import { redirect } from 'next/navigation';
import { resolveActor } from '@/server/dal/actor';
import { dashboardForRole } from '@/lib/domain/roles';
import { loadStudentDashboard } from '@/server/dal/dashboard';
import { SignOutButton } from '@/components/sign-out';

export const metadata = { title: 'Student dashboard' };
export const dynamic = 'force-dynamic';

const STATUS_STYLE: Record<string, string> = {
  assigned: 'bg-lavender text-navy',
  in_progress: 'bg-amber-50 text-amber-800',
  completed: 'bg-emerald-50 text-emerald-800',
  expired: 'bg-slate-100 text-slate-600',
  revoked: 'bg-red-50 text-red-700',
  submitted: 'bg-emerald-50 text-emerald-800',
};

export default async function StudentDashboardPage() {
  const resolved = await resolveActor();
  if (!resolved.ok) redirect('/signin?next=/student');
  if (resolved.actor.role !== 'student') redirect(dashboardForRole(resolved.actor.role));

  const dashboard = await loadStudentDashboard(resolved.actor);

  return (
    <main className="mx-auto max-w-5xl px-5 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-royal">Student</p>
          <h1 className="mt-1 text-2xl font-semibold text-navy">{dashboard.displayName}</h1>
          <p className="text-sm text-slate-600">
            {dashboard.grade ? `Grade ${dashboard.grade}` : 'Grade not recorded'}
            {dashboard.organizationName ? ` · ${dashboard.organizationName}` : ''}
          </p>
        </div>
        <SignOutButton />
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Open assessments', value: dashboard.assignments.filter((a) => ['assigned', 'in_progress'].includes(a.status)).length },
          { label: 'Completed', value: dashboard.results.filter((r) => r.status !== 'in_progress').length },
          { label: 'Reports ready', value: dashboard.results.reduce((n, r) => n + r.documents.filter((d) => d.status === 'ready').length, 0) },
          { label: 'Assessments available', value: new Set(dashboard.assignments.map((a) => a.title)).size },
        ].map((card) => (
          <div key={card.label} className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">{card.label}</p>
            <p className="mt-1 text-2xl font-semibold text-navy">{card.value}</p>
          </div>
        ))}
      </div>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-navy">Your assessments</h2>
        <p className="mt-1 text-sm text-slate-600">
          Each assessment is opened from the secure link your school issued. This list shows what has
          been assigned and how far each attempt has progressed.
        </p>

        {dashboard.assignments.length === 0 ? (
          <p className="mt-4 rounded-md bg-slate-50 p-4 text-sm text-slate-600">
            No assessments have been assigned yet. Your school counsellor will issue a secure link.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Assessment</th>
                  <th className="py-2 pr-4">Version</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Expires</th>
                </tr>
              </thead>
              <tbody>
                {dashboard.assignments.map((assignment) => (
                  <tr key={assignment.id} className="border-b border-slate-100 last:border-0">
                    <td className="py-3 pr-4 font-medium text-navy">{assignment.title}</td>
                    <td className="py-3 pr-4 text-slate-600">v{assignment.version}</td>
                    <td className="py-3 pr-4">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[assignment.status] ?? 'bg-slate-100 text-slate-600'}`}>
                        {assignment.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 text-slate-600">
                      {assignment.expiresAt ? assignment.expiresAt.toLocaleDateString('en-IN') : 'No deadline'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-navy">Your results and reports</h2>
        {dashboard.results.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No completed attempts yet.</p>
        ) : (
          <ul className="mt-4 space-y-3">
            {dashboard.results.map((result) => (
              <li key={result.sessionId} className="rounded-md border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium text-navy">{result.title}</p>
                    <p className="text-xs text-slate-500">
                      {result.submittedAt ? result.submittedAt.toLocaleDateString('en-IN') : 'Not submitted'}
                      {result.reference ? ` · ${result.reference}` : ''}
                    </p>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLE[result.status] ?? 'bg-slate-100 text-slate-600'}`}>
                    {result.status}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap gap-2 text-sm">
                  <Link
                    href={`/results/${result.sessionId}`}
                    className="rounded-md border border-slate-300 px-3 py-1.5 font-medium text-navy hover:bg-slate-50"
                  >
                    View result
                  </Link>
                  {result.documents.map((document) => (
                    <a
                      key={document.id}
                      href={`/api/report-documents/${document.id}`}
                      className={`rounded-md px-3 py-1.5 font-medium ${
                        document.status === 'ready'
                          ? 'bg-royal text-white hover:bg-royal-600'
                          : 'cursor-not-allowed bg-slate-100 text-slate-500'
                      }`}
                      aria-disabled={document.status !== 'ready'}
                    >
                      {document.status === 'ready' ? 'Student report PDF' : 'Report processing'}
                    </a>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-6 text-xs leading-relaxed text-slate-500">
        Scores are relative to your own paper. There are no population norms or percentiles behind
        them, and a report is a starting point for a conversation rather than a decision.
      </p>
    </main>
  );
}
