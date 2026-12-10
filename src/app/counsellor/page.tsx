import Link from 'next/link';
import { redirect } from 'next/navigation';
import { resolveActor } from '@/server/dal/actor';
import { dashboardForRole } from '@/lib/domain/roles';
import { loadCounsellorDashboard } from '@/server/dal/dashboard';
import { SignOutButton } from '@/components/sign-out';
import { AttemptWorkspace } from './attempt-workspace';

export const metadata = { title: 'Counsellor dashboard' };
export const dynamic = 'force-dynamic';

export default async function CounsellorDashboardPage() {
  const resolved = await resolveActor();
  if (!resolved.ok) redirect('/signin?next=/counsellor');
  if (resolved.actor.role !== 'counsellor' && resolved.actor.role !== 'admin') {
    redirect(dashboardForRole(resolved.actor.role));
  }

  const dashboard = await loadCounsellorDashboard(resolved.actor);

  return (
    <main className="mx-auto max-w-6xl px-5 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-royal">Counsellor</p>
          <h1 className="mt-1 text-2xl font-semibold text-navy">{resolved.actor.displayName}</h1>
          <p className="text-sm text-slate-600">
            {dashboard.organizationName ?? 'No institution assigned'}
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin"
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Administration
          </Link>
          <SignOutButton />
        </div>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: 'Students', value: dashboard.students },
          { label: 'Open assessments', value: dashboard.openAssignments },
          { label: 'Completed attempts', value: dashboard.completedAttempts },
          { label: 'Awaiting observations', value: dashboard.pendingNotes },
        ].map((card) => (
          <div key={card.label} className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">{card.label}</p>
            <p className="mt-1 text-2xl font-semibold text-navy">{card.value}</p>
          </div>
        ))}
      </div>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-navy">Completed attempts</h2>
            <p className="mt-1 max-w-2xl text-sm text-slate-600">
              Open an attempt to read the full score profile, add your own observations, sign off and
              generate the integrated report. Observations are versioned; nothing here is written by
              the scoring engine.
            </p>
          </div>
        </div>

        {dashboard.attempts.length === 0 ? (
          <p className="mt-4 rounded-md bg-slate-50 p-4 text-sm text-slate-600">
            No completed attempts in this institution yet.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {dashboard.attempts.map((attempt) => (
              <li key={attempt.sessionId} className="rounded-md border border-slate-200 p-4">
                <details>
                  <summary className="cursor-pointer list-none">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-navy">
                          {attempt.studentName}
                          {attempt.grade ? ` · Grade ${attempt.grade}` : ''}
                        </p>
                        <p className="text-xs text-slate-500">
                          {attempt.title}
                          {attempt.reference ? ` · ${attempt.reference}` : ''}
                          {attempt.submittedAt
                            ? ` · ${attempt.submittedAt.toLocaleDateString('en-IN')}`
                            : ''}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2 text-xs">
                        <span className={`rounded-full px-2 py-0.5 font-medium ${attempt.notesVersion ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>
                          {attempt.notesVersion ? `Notes v${attempt.notesVersion}` : 'No observations'}
                        </span>
                        <span className={`rounded-full px-2 py-0.5 font-medium ${attempt.approvalStatus === 'approved' ? 'bg-teal/10 text-teal' : 'bg-slate-100 text-slate-600'}`}>
                          {attempt.approvalStatus === 'approved' ? 'Approved' : 'Not approved'}
                        </span>
                        <span className="rounded-full bg-lavender px-2 py-0.5 font-medium text-navy">
                          {attempt.documents.filter((document) => document.status === 'ready').length} PDFs ready
                        </span>
                      </div>
                    </div>
                  </summary>

                  <AttemptWorkspace
                    sessionId={attempt.sessionId}
                    studentName={attempt.studentName}
                    assessmentTitle={attempt.title}
                    reference={attempt.reference}
                    submittedAt={attempt.submittedAt ? attempt.submittedAt.toISOString() : null}
                    notes={
                      attempt.notes
                        ? {
                            version: attempt.notes.version,
                            initialObservations: attempt.notes.initialObservations,
                            studentDiscussion: attempt.notes.studentDiscussion,
                            parentFeedback: attempt.notes.parentFeedback,
                            academicBackground: attempt.notes.academicBackground,
                            additionalStrengths: attempt.notes.additionalStrengths,
                            explorationAreas: attempt.notes.explorationAreas,
                            recommendations: attempt.notes.recommendations,
                            followUpPlan: attempt.notes.followUpPlan,
                            conclusion: attempt.notes.conclusion,
                            updatedAt: attempt.notes.updatedAt,
                          }
                        : null
                    }
                    approval={
                      attempt.approval
                        ? {
                            status: attempt.approval.status,
                            notesVersion: attempt.approval.notesVersion,
                            counsellorName: attempt.approval.counsellorName,
                            designation: attempt.approval.designation,
                            approvedAt: attempt.approval.approvedAt,
                            signatureText: attempt.approval.signatureText,
                          }
                        : null
                    }
                    documents={attempt.documents.map((document) => ({
                      id: document.id,
                      kind: document.kind,
                      reference: document.reference,
                      status: document.status,
                    }))}
                  />
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-6 text-xs leading-relaxed text-slate-500">
        A counsellor report is a working document until it is approved. The student and parent copies do
        not include your working notes. Historical reports remain reproducible from the stored
        assessment version, scoring rule, responses and notes version.
      </p>
    </main>
  );
}
