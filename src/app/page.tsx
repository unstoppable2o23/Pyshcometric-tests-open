import Link from 'next/link';
import { resolveActor } from '@/server/dal/actor';
import { dashboardForRole, ROLE_LABEL } from '@/lib/domain/roles';
import { ASSESSMENTS, EXPECTED_QUESTION_COUNTS, TOTAL_QUESTION_COUNT } from '@/server/content/platform';
import { env } from '@/server/env';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const actor = await resolveActor();
  const isDev = env.ALLOW_DEV_LOGIN && env.NODE_ENV !== 'production';

  return (
    <main>
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-5 py-16">
          <p className="text-xs font-semibold uppercase tracking-wide text-royal">
            Grades 8 to 12 · nine assessments · {TOTAL_QUESTION_COUNT} authored questions
          </p>
          <h1 className="mt-2 max-w-3xl text-3xl leading-tight font-semibold text-navy sm:text-4xl">
            Understand what you are drawn to, before choosing a path
          </h1>
          <p className="mt-4 max-w-3xl text-base leading-relaxed text-slate-600">
            A deterministic guidance platform for students, counsellors and families. Every score comes
            from fixed answer keys and arithmetic over the student&rsquo;s own responses. Every
            narrative comes from authored, versioned templates. No AI, no population norms, and no
            invented observations.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            {actor.ok ? (
              <Link
                href={dashboardForRole(actor.actor.role)}
                className="rounded-md bg-royal px-5 py-2.5 text-sm font-semibold text-white hover:bg-royal-600"
              >
                Open my dashboard
              </Link>
            ) : (
              <Link
                href="/signin"
                className="rounded-md bg-royal px-5 py-2.5 text-sm font-semibold text-white hover:bg-royal-600"
              >
                Sign in
              </Link>
            )}
            <Link
              href="#assessments"
              className="rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-navy hover:border-slate-400"
            >
              See the assessments
            </Link>
          </div>
          {actor.ok ? (
            <p className="mt-4 text-sm text-slate-600">
              Signed in as <span className="font-medium text-navy">{actor.actor.displayName}</span> ·{' '}
              {ROLE_LABEL[actor.actor.role]}
            </p>
          ) : null}
        </div>
      </section>

      <section id="assessments" className="mx-auto max-w-5xl px-5 py-14">
        <h2 className="text-xl font-semibold text-navy">The assessment catalogue</h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
          Each assessment has a fixed item bank and its own student PDF, counsellor PDF and parent
          summary. Every attempt stores the exact assessment version and scoring rule it used.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ASSESSMENTS.map((assessment) => (
            <article key={assessment.slug} className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-teal">{assessment.category}</p>
              <h3 className="mt-1 text-sm font-semibold text-navy">{assessment.title}</h3>
              <p className="mt-1 text-xs text-slate-500">
                {EXPECTED_QUESTION_COUNTS[assessment.slug]} questions ·{' '}
                {assessment.dimensions.length} dimensions
              </p>
              <p className="mt-2 text-sm text-slate-600">{assessment.summary}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-14">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-6">
            <h3 className="text-sm font-semibold text-teal">What the platform does</h3>
            <ul className="mt-2 space-y-2 text-sm text-slate-700">
              <li>Measures reasoning with correct-answer items and interests with a five-point scale.</li>
              <li>Compares profiles with a transparent weighted model you can read.</li>
              <li>Gives the student, the counsellor and the parent a document written for them.</li>
              <li>Keeps counsellor observations human-authored, versioned and signed off.</li>
            </ul>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-6">
            <h3 className="text-sm font-semibold text-navy">What it does not do</h3>
            <ul className="mt-2 space-y-2 text-sm text-slate-700">
              <li>Compare a student with other students. There is no norm group behind it.</li>
              <li>Measure intelligence or diagnose a condition. It is not a clinical instrument.</li>
              <li>Predict a career, or decide eligibility for anything.</li>
              <li>Use AI to write questions, scores or observations.</li>
            </ul>
          </div>
        </div>

        <div className="mt-10">
          <h2 className="text-xl font-semibold text-navy">Who uses it</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Student', 'Open the secure link, answer at your own pace within the server-held timer, then read your report.'],
              ['Counsellor', 'Review the full profile, add your own observations, sign off and generate an integrated report.'],
              ['Parent / guardian', 'Read a plain-language summary of the same stored scores, without the counsellor working notes.'],
              ['Administrator', 'Manage staff access, institutional branding, retention and the published catalogue.'],
            ].map(([title, detail]) => (
              <div key={title} className="rounded-lg border border-slate-200 bg-white p-5">
                <h3 className="text-sm font-semibold text-navy">{title}</h3>
                <p className="mt-1 text-sm text-slate-600">{detail}</p>
              </div>
            ))}
          </div>
        </div>

        {isDev ? (
          <section className="mt-12 rounded-lg border border-dashed border-slate-300 bg-white p-6">
            <h2 className="text-sm font-semibold text-navy">Development build</h2>
            <p className="mt-2 text-sm text-slate-600">
              Run <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">npm run db:seed</code>{' '}
              to create the catalogue, demo accounts and one assignment link per assessment. Then{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">npm run demo:report</code>{' '}
              to render the full document set without a browser.
            </p>
            <ul className="mt-3 space-y-1 text-xs text-slate-500">
              <li>Student: student@psychometric.local</li>
              <li>Parent: parent@psychometric.local</li>
              <li>Counsellor: counsellor@psychometric.local</li>
              <li>Administrator: admin@psychometric.local</li>
            </ul>
          </section>
        ) : null}

        <p className="mt-10 border-t border-slate-200 pt-6 text-xs leading-relaxed text-slate-500">
          This platform provides educational guidance. Its assessments are not clinical, medical or
          diagnostic instruments, and results should never be used on their own to decide admission,
          eligibility or a student&rsquo;s future.
        </p>
      </section>
    </main>
  );
}
