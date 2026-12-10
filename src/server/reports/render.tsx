/**
 * Report rendering pipeline for versioned report artefacts.
 *
 * Each audience copy is a row in `report_documents` with its own reference and
 * byte copy. Rendering is deterministic: the same stored scores, notes version
 * and branding always produce the same document, which is what makes a
 * historical report reproducible years later.
 *
 * Why the database rather than a directory: serverless hosts provide a read-only
 * bundle and an ephemeral /tmp, so a filesystem path is not a durable store. The
 * `content` column is authoritative.
 */
import 'server-only';
import { renderToBuffer } from '@react-pdf/renderer';
import { getDb } from '../db/client';
import { buildResultPayload } from '../dal/attempts';
import { latestApproval, latestNotes } from '../dal/reports';
import type { ProfileMatch, ReportKind } from '@/lib/domain/platform';
import type { DimensionScore } from '@/lib/domain/types';
import { PlatformReport, type PlatformReportData } from './platform-report';
import { unicodeFontAvailable } from './fonts';

export interface RenderOutcome {
  documentId: string;
  kind: ReportKind;
  reference: string;
  byteSize: number;
  pageCountNote: string;
}

type DocumentRow = {
  id: string;
  kind: ReportKind;
  reference: string;
  status: 'pending' | 'generating' | 'ready' | 'failed';
  session_id: string | null;
  organization_id: string;
  student_id: string;
  assessment_slug: string;
  metadata: unknown;
};

const AUDIENCE_WITH_NOTES: ReportKind[] = ['counsellor', 'integrated'];

function durationMinutes(startedAt: Date, completedAt: Date): number {
  return Math.max(1, Math.round((completedAt.getTime() - startedAt.getTime()) / 60000));
}

/**
 * Loads one report document row. The caller is expected to have authorised the
 * request; this function is only the renderer's read path.
 */
async function loadDocument(documentId: string): Promise<DocumentRow> {
  const db = await getDb();
  const row = (
    await db.query<DocumentRow>(
      `select id, kind, reference, status, session_id, organization_id, student_id,
              assessment_slug, metadata
         from report_documents where id = $1`,
      [documentId],
    )
  ).rows[0];
  if (!row) throw new Error(`report document ${documentId} not found`);
  return row;
}

async function buildReportData(document: DocumentRow): Promise<PlatformReportData> {
  if (!document.session_id) {
    throw new Error(`report document ${document.reference} has no scored attempt`);
  }

  const payload = await buildResultPayload(document.session_id);
  const { meta, assessment, dimensions, matches, narrative, personalityCode, branding } = payload;

  // Only the counsellor and integrated copies carry human-authored notes. A
  // student or parent copy must never silently include a working note.
  const withNotes = AUDIENCE_WITH_NOTES.includes(document.kind);
  const [notes, approval] = withNotes
    ? await Promise.all([latestNotes(document.session_id), latestApproval(document.session_id)])
    : [null, null];

  return {
    kind: document.kind,
    studentName: meta.display_name,
    grade: meta.grade,
    schoolName: meta.school_name,
    assessmentTitle: meta.title,
    assessmentShortTitle: assessment.shortTitle,
    assessmentVersion: meta.version,
    reference: document.reference,
    completedAt: meta.submitted_at,
    generatedAt: new Date(),
    answeredQuestions: meta.answered_count,
    totalQuestions: meta.question_count,
    durationMinutes: durationMinutes(meta.started_at, meta.submitted_at),
    dimensions: dimensions as DimensionScore[],
    matches: matches as ProfileMatch[],
    narrative,
    personalityCode,
    branding,
    methodology: assessment.methodology,
    limitations: assessment.limitations,
    disclaimer:
      'This report is educational guidance based on the student’s own answers. It is not a clinical, medical or diagnostic record, and it must not be used on its own to decide admission, eligibility, a scholarship or a subject restriction.',
    notes,
    approval,
  };
}

async function renderDocument(document: DocumentRow): Promise<RenderOutcome> {
  const db = await getDb();

  await db.query(
    `update report_documents set status = 'generating', error = null where id = $1`,
    [document.id],
  );

  try {
    const data = await buildReportData(document);
    const buffer = await renderToBuffer(<PlatformReport data={data} />);

    await db.query(
      `update report_documents
          set status = 'ready',
              content = $2,
              byte_size = $3,
              generated_at = now(),
              error = null,
              metadata = coalesce(metadata, '{}'::jsonb) || $4::jsonb
        where id = $1`,
      [
        document.id,
        buffer,
        buffer.byteLength,
        JSON.stringify({
          assessmentVersion: data.assessmentVersion,
          templateVersion: data.branding.templateVersion,
          notesVersion: data.notes?.version ?? null,
          audiences: data.kind,
        }),
      ],
    );

    return {
      documentId: document.id,
      kind: document.kind,
      reference: document.reference,
      byteSize: buffer.byteLength,
      pageCountNote: unicodeFontAvailable()
        ? 'rendered with Unicode font'
        : 'rendered with Helvetica; Devanagari glyphs will not display',
    };
  } catch (err) {
    const message = (err as Error).message.slice(0, 1000);
    await db.query(
      `update report_documents set status = 'failed', error = $2 where id = $1`,
      [document.id, message],
    );
    throw err;
  }
}

/** Renders one stored report document by id. */
export async function renderReportDocument(documentId: string): Promise<RenderOutcome> {
  const document = await loadDocument(documentId);
  return renderDocument(document);
}

/**
 * Renders every audience copy created for an attempt. A failure on one copy is
 * reported per document rather than hiding the others.
 */
export async function renderReportsForSession(sessionId: string): Promise<{
  outcomes: RenderOutcome[];
  failures: { documentId: string; kind: ReportKind; error: string }[];
}> {
  const db = await getDb();
  const rows = (
    await db.query<DocumentRow>(
      `select id, kind, reference, status, session_id, organization_id, student_id,
              assessment_slug, metadata
         from report_documents
        where session_id = $1 and kind in ('student','counsellor','parent')
        order by case kind when 'student' then 1 when 'counsellor' then 2 else 3 end`,
      [sessionId],
    )
  ).rows;

  const outcomes: RenderOutcome[] = [];
  const failures: { documentId: string; kind: ReportKind; error: string }[] = [];

  for (const row of rows) {
    try {
      outcomes.push(await renderDocument(row));
    } catch (err) {
      failures.push({
        documentId: row.id,
        kind: row.kind,
        error: (err as Error).message.slice(0, 500),
      });
    }
  }

  return { outcomes, failures };
}
