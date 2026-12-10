import Link from 'next/link';
import { redirect } from 'next/navigation';
import { buildResultPayload, loadResult } from '@/server/dal/attempts';
import { requireActor } from '@/server/dal/actor';
import { listReportDocuments } from '@/server/dal/reports';
import type { ReportKind } from '@/lib/domain/platform';

export const metadata = { title: 'Your result' };
export const dynamic = 'force-dynamic';

const AUDIENCE_LABEL: Record<ReportKind, string> = {
  student: 'Student report',
  counsellor: 'Counsellor report',
  parent: 'Parent summary',
  integrated: 'Integrated guidance report',
};

function documentsForRole(role: string, documents: Awaited<ReturnType<typeof listReportDocuments>>) {
  if (role === 'student') return documents.filter((document) => document.kind === 'student');
  if (role === 'parent') return documents.filter((document) => document.kind === 'parent');
  return documents;
}

export default async function ResultsPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const actor = await requireActor().catch(() => redirect('/'));

  // Authorisation happens in the data access layer, which knows the difference
  // between a student reading their own result and staff reading one inside
  // their organisation. This page must not re-implement that rule.
  let meta;
  try {
    meta = await loadResult(actor, sessionId);
  } catch {
    return (
      <main className="mx-auto max-w-xl px-5 py-16">
        <div className="rounded-lg border border-slate-200 bg-white p-8">
          <h1 className="text-xl font-semibold text-navy">Report not available</h1>
          <p className="mt-2 text-sm text-slate-600">
            This result does not exist, or it is not yours to view.
          </p>
          <Link href="/" className="mt-6 inline-block text-sm font-medium text-royal hover:underline">
            Back to the home page
          </Link>
        </div>
      </main>
    );
  }

  if (meta.status === 'in_progress') redirect('/');

  const payload = await buildResultPayload(sessionId);
  const { assessment, dimensions, matches, narrative, personalityCode } = payload;

  const allDocuments = await listReportDocuments(sessionId);
  const documents = documentsForRole(actor.role, allDocuments);

  const aptitude = [...dimensions].filter((d) => d.kind === 'aptitude').sort((a, b) => a.rank - b.rank);
  const interest = [...dimensions].filter((d) => d.kind === 'interest').sort((a, b) => a.rank - b.rank);

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <header className="rounded-lg border border-slate-200 bg-white p-7">
        <p className="text-xs font-semibold uppercase tracking-wide text-royal">Assessment complete</p>
        <h1 className="mt-1 text-2xl font-semibold text-navy">{assessment.title}</h1>
        <p className="mt-1 text-sm text-slate-600">
          Reference <span className="font-mono">{meta.reference ?? sessionId.slice(0, 8)}</span>
          {meta.submitted_at ? ` · ${meta.submitted_at.toLocaleDateString('en-IN')}` : ''}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Version {meta.version} · {meta.school_name} · {assessment.category}
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          {documents.length === 0 ? (
            <p className="rounded-md bg-amber-50 px-4 py-2 text-sm text-amber-800">
              Report documents are still being generated. Refresh in a moment.
            </p>
          ) : (
            documents.map((document) => (
              <a
                key={document.id}
                href={`/api/report-documents/${document.id}`}
                className={`rounded-md px-4 py-2.5 text-sm font-semibold ${
                  document.status === 'ready'
                    ? 'bg-royal text-white hover:bg-royal-600'
                    : 'cursor-not-allowed bg-slate-100 text-slate-500'
                }`}
                aria-disabled={document.status !== 'ready'}
              >
                {document.status === 'ready' ? 'Download' : 'Processing'} {AUDIENCE_LABEL[document.kind]}
              </a>
            ))
          )}
        </div>
      </header>

      {personalityCode ? (
        <section className="mt-6 rounded-lg border border-lavender bg-white p-7">
          <h2 className="text-lg font-semibold text-navy">Tentative preference code</h2>
          <p className="mt-2 text-3xl font-semibold tracking-widest text-royal">{personalityCode.code}</p>
          <p className="mt-1 text-sm text-slate-600">
            {personalityCode.letters
              .map((letter) =>
                letter.clear
                  ? `${letter.preference} (${letter.letter})`
                  : `unclear on ${letter.key}`,
              )
              .join(' · ')}
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Exploratory and MBTI-inspired only. This is not the official MBTI instrument, and an
            unclear letter is shown as X rather than forced to one side.
          </p>
        </section>
      ) : null}

      {/* Matches */}
      {matches.length > 0 ? (
        <section className="mt-6 rounded-lg border border-slate-200 bg-white p-7">
          <h2 className="text-lg font-semibold text-navy">{assessment.recommendationLabel}</h2>
          <p className="mt-1 text-sm text-slate-600">
            A weighted comparison of your own dimension scores. Not a prediction, and not a ranking
            against other students.
          </p>
          <ol className="mt-4 space-y-3">
            {matches.slice(0, 10).map((match, index) => (
              <li key={match.key}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-medium text-navy">
                    {index + 1}. {match.label}
                  </span>
                  <span className="font-mono text-navy">{Math.round(match.fitScore)}%</span>
                </div>
                <div className="mt-1 h-2 w-full rounded bg-slate-100">
                  <div className="h-2 rounded bg-royal" style={{ width: `${match.fitScore}%` }} />
                </div>
                <p className="mt-1 text-xs text-slate-500">{match.summary}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {match.contributingDimensions.join(' · ')}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {/* Dimensions */}
      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-7">
        <h2 className="text-lg font-semibold text-navy">Your dimension scores</h2>
        <p className="mt-1 text-sm text-slate-600">
          Measured aptitude and stated interests are reported separately, because they answer different
          questions. Scores are relative to your own paper only.
        </p>

        {[
          ['Measured aptitude', aptitude, 'bg-royal'],
          ['Stated interests', interest, 'bg-teal'],
        ].map(([title, list, colour]) => (
          <div key={title as string} className="mt-5">
            <h3 className="text-sm font-semibold text-navy">{title as string}</h3>
            <ul className="mt-2 space-y-2">
              {(list as typeof dimensions).map((dimension) => (
                <li key={dimension.key}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span className="text-slate-700">{dimension.label}</span>
                    <span className="font-mono text-slate-700">
                      {Math.round(dimension.normalizedScore)}
                      <span className="ml-1 text-xs text-slate-400">
                        ({dimension.itemsAnswered}/{dimension.itemsTotal})
                      </span>
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full rounded bg-slate-100">
                    <div
                      className={`h-2 rounded ${colour as string}`}
                      style={{ width: `${dimension.normalizedScore}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      {/* Narrative */}
      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-7">
        <h2 className="text-lg font-semibold text-navy">What this means</h2>
        <div className="mt-3 space-y-3">
          {narrative.interpretation.map((paragraph, index) => (
            <p key={index} className="text-sm leading-relaxed text-slate-700">
              {paragraph}
            </p>
          ))}
        </div>
      </section>

      {/* Recommendations */}
      {narrative.recommendations.length > 0 ? (
        <section className="mt-6 rounded-lg border border-slate-200 bg-white p-7">
          <h2 className="text-lg font-semibold text-navy">Suggestions</h2>
          <div className="mt-3 space-y-4">
            {narrative.recommendations.map((recommendation, index) => (
              <div key={`${index}-${recommendation.title}`}>
                <h3 className="text-sm font-semibold text-navy">{recommendation.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-slate-700">{recommendation.detail}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Action plan */}
      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-7">
        <h2 className="text-lg font-semibold text-navy">Your action plan</h2>
        {narrative.actionPlan.map((block, index) => (
          <div key={`${index}-${block.window}`} className="mt-4">
            <h3 className="text-sm font-semibold text-royal">{block.window}</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-700">
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{item}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-6">
        <h2 className="text-sm font-semibold text-amber-900">Before you act on this</h2>
        <p className="mt-2 text-sm leading-relaxed text-amber-900">
          This report is educational guidance based on your own answers. It is not a clinical,
          medical or diagnostic record, and it must not be used on its own to decide admission,
          eligibility, a scholarship or a subject restriction. {assessment.limitations}
        </p>
      </section>

      <div className="mt-8 flex flex-wrap gap-4 text-sm">
        <Link href="/" className="font-medium text-royal hover:underline">
          Home
        </Link>
        <Link href="/student" className="font-medium text-royal hover:underline">
          Student dashboard
        </Link>
      </div>
    </main>
  );
}
