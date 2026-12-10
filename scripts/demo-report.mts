/**
 * End-to-end smoke run: seed -> nine attempts -> submit -> render every report.
 *
 * Proves the whole platform works against a real database without the UI or any
 * external credentials. For each of the nine assessments it completes one paper,
 * submits it, renders the student/counsellor/parent documents and writes the
 * bytes to `.reports/demo/` for inspection.
 *
 *   npm run demo:report
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { getDb } from '../src/server/db/client';
import { seed } from '../src/server/db/seed';
import { renderReportsForSession } from '../src/server/reports/render';
import { unicodeFontAvailable } from '../src/server/reports/fonts';
import { saveAnswers, startAttempt, submitAttempt } from '../src/server/dal/attempts';
import type { Actor } from '../src/server/dal/actor';
import { generateAssessmentToken, hashToken } from '../src/server/auth/tokens';
import { ASSESSMENTS } from '../src/server/content/platform';

interface DocumentRow {
  id: string;
  kind: 'student' | 'counsellor' | 'parent' | 'integrated';
  reference: string;
  status: string;
  byte_size: number | null;
  content: Uint8Array | null;
}

async function main(): Promise<void> {
  await seed();
  const db = await getDb();

  const who = await db.query<{ user_id: string; student_id: string; org: string; name: string }>(
    `select p.id as user_id, s.id as student_id, s.organization_id as org, s.display_name as name
       from profiles p join students s on s.user_id = p.id
      where p.email = 'student@psychometric.local'`,
  );
  const row = who.rows[0];

  const actor: Actor = {
    userId: row.user_id,
    role: 'student',
    organizationId: row.org,
    displayName: row.name,
    studentId: row.student_id,
  };

  const outputRoot = path.resolve('.reports', 'demo');
  let totalDocuments = 0;
  let totalBytes = 0;

  for (const assessment of ASSESSMENTS) {
    const version = (
      await db.query<{ id: string }>(
        `select av.id from assessment_versions av
           join assessments a on a.id = av.assessment_id
          where a.slug = $1 and av.status = 'published'`,
        [assessment.slug],
      )
    ).rows[0];
    if (!version) throw new Error(`no published version for ${assessment.slug}`);

    const token = generateAssessmentToken();
    await db.query(
      `update assessment_assignments set revoked_at = now(), status = 'revoked'
        where student_id = $1 and assessment_version_id = $2 and status in ('assigned','in_progress')`,
      [row.student_id, version.id],
    );
    await db.query(
      `insert into assessment_assignments
         (organization_id, student_id, assessment_version_id, token_hash, token_hint, max_attempts)
       values ($1,$2,$3,$4,'demo',1)`,
      [row.org, row.student_id, version.id, hashToken(token)],
    );

    const attempt = await startAttempt(actor, token);

    // A deliberately varied paper: likert answers alternate, objective items pick
    // a real option. The exact pattern is not important to the smoke test.
    await saveAnswers(
      actor,
      attempt.sessionId,
      attempt.questions.map((question, index) => ({
        questionId: question.id,
        value:
          question.type === 'likert'
            ? String(([5, 4, 3, 2, 1] as const)[index % 5])
            : (question.options[index % Math.max(1, question.options.length)]?.id ??
              question.options[0]?.id ??
              ''),
      })),
    );

    const result = await submitAttempt(actor, attempt.sessionId);
    const rendered = await renderReportsForSession(attempt.sessionId);
    if (rendered.failures.length > 0) {
      throw new Error(
        `${assessment.slug}: ${rendered.failures.map((failure) => `${failure.kind}: ${failure.error}`).join('; ')}`,
      );
    }

    const documents = (
      await db.query<DocumentRow>(
        `select id, kind, reference, status, byte_size, content
           from report_documents where session_id = $1
          order by case kind when 'student' then 1 when 'counsellor' then 2 else 3 end`,
        [attempt.sessionId],
      )
    ).rows;

    const dir = path.join(outputRoot, assessment.slug);
    await fs.mkdir(dir, { recursive: true });

    for (const document of documents) {
      if (document.status !== 'ready' || !document.content) {
        throw new Error(`${assessment.slug}/${document.kind}: document is ${document.status}`);
      }
      const bytes = Buffer.from(document.content);
      await fs.writeFile(path.join(dir, `${document.kind}-${document.reference}.pdf`), bytes);
      totalDocuments += 1;
      totalBytes += bytes.byteLength;
    }

    console.log(
      `  ${assessment.slug.padEnd(32)} ${result.reference.padEnd(24)} ${documents
        .map((document) => document.kind)
        .join(', ')}`,
    );
  }

  const ready = await db.query<{ n: number }>(
    `select count(*)::int as n from report_documents where status = 'ready'`,
  );

  console.log(`\n  assessments: ${ASSESSMENTS.length}`);
  console.log(`  documents rendered: ${totalDocuments}`);
  console.log(`  documents ready in db: ${ready.rows[0]?.n ?? 0}`);
  console.log(`  total bytes: ${totalBytes}`);
  console.log(`  unicode font installed: ${unicodeFontAvailable()}`);
  console.log(`  output: ${outputRoot}\n`);

  process.exit(totalDocuments === ASSESSMENTS.length * 3 ? 0 : 1);
}

main().catch((err) => {
  console.error((err as Error).stack);
  process.exit(1);
});
