import Link from 'next/link';
import { redirect } from 'next/navigation';
import { resolveActor } from '@/server/dal/actor';
import { dashboardForRole } from '@/lib/domain/roles';
import { loadParentDashboard } from '@/server/dal/dashboard';
import { SignOutButton } from '@/components/sign-out';

export const metadata = { title: 'Parent dashboard' };
export const dynamic = 'force-dynamic';

export default async function ParentDashboardPage() {
  const resolved = await resolveActor();
  if (!resolved.ok) redirect('/signin?next=/parent');
  if (resolved.actor.role !== 'parent') redirect(dashboardForRole(resolved.actor.role));

  const dashboard = await loadParentDashboard(resolved.actor);

  return (
    <main className="mx-auto max-w-4xl px-5 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-royal">Parent / guardian</p>
          <h1 className="mt-1 text-2xl font-semibold text-navy">{resolved.actor.displayName}</h1>
          <p className="text-sm text-slate-600">
            Parent summaries for the children linked to this account.
          </p>
        </div>
        <SignOutButton />
      </header>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-navy">Linked children</h2>
        {dashboard.children.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">
            No child is linked to this account yet. Ask the school counsellor to add the link.
          </p>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {dashboard.children.map((child) => (
              <li key={child.id} className="rounded-md border border-slate-200 p-4">
                <p className="font-medium text-navy">{child.name}</p>
                <p className="text-xs text-slate-500">
                  {child.grade ? `Grade ${child.grade}` : 'Grade not recorded'}
                  {child.school ? ` · ${child.school}` : ''}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-navy">Parent summaries</h2>
        <p className="mt-1 text-sm text-slate-600">
          A plain-language summary written from the same stored scores as the student report. The
          counsellor&rsquo;s working notes are not included in this copy.
        </p>
        {dashboard.documents.length === 0 ? (
          <p className="mt-3 rounded-md bg-slate-50 p-4 text-sm text-slate-600">
            No parent summary is available yet. It appears after an assessment is submitted and the
            report has been generated.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {dashboard.documents.map((document) => (
              <li key={document.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 p-4">
                <div>
                  <p className="font-medium text-navy">
                    {document.studentName} · {document.assessmentTitle}
                  </p>
                  <p className="text-xs text-slate-500">
                    {document.submittedAt ? document.submittedAt.toLocaleDateString('en-IN') : 'Date not recorded'}
                    {' · '}
                    {document.reference}
                  </p>
                </div>
                {document.status === 'ready' ? (
                  <a
                    href={`/api/report-documents/${document.id}`}
                    className="rounded-md bg-royal px-4 py-2 text-sm font-semibold text-white hover:bg-royal-600"
                  >
                    Download parent summary
                  </a>
                ) : (
                  <span className="rounded-md bg-slate-100 px-4 py-2 text-sm text-slate-500">
                    Processing
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-navy">Consent and data</h2>
        {dashboard.consents.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No consent record has been captured yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm text-slate-700">
            {dashboard.consents.map((consent) => (
              <li key={`${consent.studentId}-${consent.type}-${consent.grantedAt.toISOString()}`} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2 last:border-0">
                <span className="capitalize">{consent.type.replaceAll('_', ' ')}</span>
                <span className={consent.granted ? 'text-emerald-700' : 'text-red-700'}>
                  {consent.granted ? 'Granted' : 'Withdrawn'} · {consent.grantedAt.toLocaleDateString('en-IN')}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-slate-500">
          Data is retained under the school&rsquo;s configured retention policy. You can ask the school
          to correct or delete a record at any time.
        </p>
      </section>

      <p className="mt-6 text-xs leading-relaxed text-slate-500">
        These summaries are educational guidance, not a clinical or diagnostic record. They are meant
        to support a conversation at home and with the school counsellor.
      </p>

      <Link href="/" className="mt-6 inline-block text-sm font-medium text-royal hover:underline">
        Back to home
      </Link>
    </main>
  );
}
