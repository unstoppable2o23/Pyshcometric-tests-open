/**
 * Counselling workflow and report artefact access.
 *
 * Observations are always human-authored. Nothing in this module composes a
 * clinical opinion, and no function writes a note that a counsellor did not
 * type. Version numbers make it possible to reproduce exactly which notes were
 * approved alongside a report.
 */
import 'server-only';
import { getDb } from '../db/client';
import {
  assertMayAccessStudent,
  assertSameOrganization,
  AuthorizationError,
  isAdmin,
  isStaff,
  requireCounsellor,
  type Actor,
} from './actor';
import type {
  CounsellorApprovalView,
  CounsellorNotesView,
  ReportMeta,
} from '@/lib/domain/platform';
import { buildResultPayload } from './attempts';

/* -------------------------------------------------------------------------- */
/* Notes                                                                       */
/* -------------------------------------------------------------------------- */

type NotesRow = {
  id: string;
  counsellor_id: string;
  counsellor_name: string | null;
  version: number;
  initial_observations: string;
  student_discussion: string;
  parent_feedback: string;
  academic_background: string;
  additional_strengths: string;
  exploration_areas: string;
  recommendations: string;
  follow_up_plan: string;
  conclusion: string;
  updated_at: Date;
};

function toNotesView(row: NotesRow): CounsellorNotesView {
  return {
    id: row.id,
    counsellorId: row.counsellor_id,
    counsellorName: row.counsellor_name ?? 'Counsellor',
    version: row.version,
    initialObservations: row.initial_observations,
    studentDiscussion: row.student_discussion,
    parentFeedback: row.parent_feedback,
    academicBackground: row.academic_background,
    additionalStrengths: row.additional_strengths,
    explorationAreas: row.exploration_areas,
    recommendations: row.recommendations,
    followUpPlan: row.follow_up_plan,
    conclusion: row.conclusion,
    updatedAt: row.updated_at.toISOString(),
  };
}

export async function latestNotes(sessionId: string): Promise<CounsellorNotesView | null> {
  const db = await getDb();
  const row = (
    await db.query<NotesRow>(
      `select n.*, p.display_name as counsellor_name
         from counsellor_notes n
         join profiles p on p.id = n.counsellor_id
        where n.session_id = $1
        order by n.version desc
        limit 1`,
      [sessionId],
    )
  ).rows[0];
  return row ? toNotesView(row) : null;
}

type NotesListInput = {
  initialObservations: string;
  studentDiscussion: string;
  parentFeedback: string;
  academicBackground: string;
  additionalStrengths: string;
  explorationAreas: string;
  recommendations: string;
  followUpPlan: string;
  conclusion: string;
};

export async function saveCounsellorNotes(
  actor: Actor,
  sessionId: string,
  input: NotesListInput,
): Promise<CounsellorNotesView> {
  requireCounsellor(actor);
  const db = await getDb();

  const session = (
    await db.query<{ organization_id: string; student_id: string; status: string }>(
      `select organization_id, student_id, status from assessment_sessions where id = $1`,
      [sessionId],
    )
  ).rows[0];
  if (!session) throw new AuthorizationError('not_found');
  assertSameOrganization(actor, session.organization_id);
  assertMayAccessStudent(actor, session.student_id);
  if (session.status === 'in_progress') {
    throw new AuthorizationError('forbidden');
  }

  return db.tx(async (tx) => {
    const nextVersion = (
      await tx.query<{ version: number }>(
        `select coalesce(max(version), 0) + 1 as version from counsellor_notes where session_id = $1`,
        [sessionId],
      )
    ).rows[0].version;

    const inserted = (
      await tx.query<NotesRow>(
        `insert into counsellor_notes
           (session_id, counsellor_id, version, initial_observations, student_discussion,
            parent_feedback, academic_background, additional_strengths, exploration_areas,
            recommendations, follow_up_plan, conclusion)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         returning *, (select display_name from profiles where id = $2) as counsellor_name`,
        [
          sessionId,
          actor.userId,
          nextVersion,
          input.initialObservations.slice(0, 8000),
          input.studentDiscussion.slice(0, 8000),
          input.parentFeedback.slice(0, 8000),
          input.academicBackground.slice(0, 8000),
          input.additionalStrengths.slice(0, 8000),
          input.explorationAreas.slice(0, 8000),
          input.recommendations.slice(0, 8000),
          input.followUpPlan.slice(0, 8000),
          input.conclusion.slice(0, 8000),
        ],
      )
    ).rows[0];

    await tx.query(
      `insert into audit_logs (actor_id, actor_role, action, entity_type, entity_id, metadata)
       values ($1, 'counsellor', 'counsellor.notes_saved', 'assessment_session', $2, $3)`,
      [actor.userId, sessionId, JSON.stringify({ version: nextVersion })],
    );

    return toNotesView(inserted);
  });
}

/* -------------------------------------------------------------------------- */
/* Approval                                                                    */
/* -------------------------------------------------------------------------- */

type ApprovalRow = {
  id: string;
  counsellor_id: string;
  counsellor_name: string | null;
  notes_version: number;
  status: 'draft' | 'approved' | 'withdrawn';
  designation: string | null;
  approved_at: Date | null;
  signature_text: string | null;
};

function toApprovalView(row: ApprovalRow): CounsellorApprovalView {
  return {
    id: row.id,
    counsellorId: row.counsellor_id,
    counsellorName: row.counsellor_name ?? 'Counsellor',
    notesVersion: row.notes_version,
    status: row.status,
    designation: row.designation,
    approvedAt: row.approved_at ? row.approved_at.toISOString() : null,
    signatureText: row.signature_text,
  };
}

export async function latestApproval(sessionId: string): Promise<CounsellorApprovalView | null> {
  const db = await getDb();
  const row = (
    await db.query<ApprovalRow>(
      `select a.*, p.display_name as counsellor_name
         from counsellor_approvals a
         join profiles p on p.id = a.counsellor_id
        where a.session_id = $1
        order by a.created_at desc
        limit 1`,
      [sessionId],
    )
  ).rows[0];
  return row ? toApprovalView(row) : null;
}

export async function approveCounsellorReport(
  actor: Actor,
  sessionId: string,
  input: { notesVersion: number; designation: string; signatureText: string },
): Promise<CounsellorApprovalView> {
  requireCounsellor(actor);
  const db = await getDb();

  const session = (
    await db.query<{ organization_id: string; student_id: string; status: string }>(
      `select organization_id, student_id, status from assessment_sessions where id = $1`,
      [sessionId],
    )
  ).rows[0];
  if (!session) throw new AuthorizationError('not_found');
  assertSameOrganization(actor, session.organization_id);
  assertMayAccessStudent(actor, session.student_id);
  if (session.status === 'in_progress') throw new AuthorizationError('forbidden');

  const notes = (
    await db.query<{ version: number }>(
      `select version from counsellor_notes
        where session_id = $1 and counsellor_id = $2 and version = $3`,
      [sessionId, actor.userId, input.notesVersion],
    )
  ).rows[0];
  if (!notes) throw new AuthorizationError('not_found');

  return db.tx(async (tx) => {
    const row = (
      await tx.query<ApprovalRow>(
        `insert into counsellor_approvals
           (session_id, counsellor_id, notes_version, status, counsellor_name, designation,
            approved_at, signature_text)
         values ($1,$2,$3,'approved',
                 (select display_name from profiles where id = $2), $4, now(), $5)
         on conflict (session_id, counsellor_id, notes_version) do update
           set status = 'approved', designation = excluded.designation,
               approved_at = now(), signature_text = excluded.signature_text,
               counsellor_name = excluded.counsellor_name
         returning *, (select display_name from profiles where id = $2) as counsellor_name`,
        [sessionId, actor.userId, input.notesVersion, input.designation.slice(0, 200), input.signatureText.slice(0, 200)],
      )
    ).rows[0];

    await tx.query(
      `insert into audit_logs (actor_id, actor_role, action, entity_type, entity_id, metadata)
       values ($1, 'counsellor', 'counsellor.report_approved', 'assessment_session', $2, $3)`,
      [actor.userId, sessionId, JSON.stringify({ notesVersion: input.notesVersion })],
    );

    return toApprovalView(row);
  });
}

export async function withdrawApproval(actor: Actor, sessionId: string): Promise<void> {
  requireCounsellor(actor);
  const db = await getDb();
  await db.query(
    `update counsellor_approvals
        set status = 'withdrawn'
      where session_id = $1 and counsellor_id = $2 and status = 'approved'`,
    [sessionId, actor.userId],
  );
  await db.query(
    `insert into audit_logs (actor_id, actor_role, action, entity_type, entity_id)
     values ($1, 'counsellor', 'counsellor.approval_withdrawn', 'assessment_session', $2)`,
    [actor.userId, sessionId],
  );
}

/* -------------------------------------------------------------------------- */
/* Report documents                                                            */
/* -------------------------------------------------------------------------- */

type DocumentRow = {
  id: string;
  kind: 'student' | 'counsellor' | 'parent' | 'integrated';
  reference: string;
  status: 'pending' | 'generating' | 'ready' | 'failed';
  generated_at: Date | null;
  error: string | null;
  byte_size: number | null;
  organization_id: string;
  student_id: string;
  session_id: string | null;
  assessment_slug: string;
};

const DOCUMENT_COLUMNS = `id, kind, reference, status, generated_at, error, byte_size,
  organization_id, student_id, session_id, assessment_slug`;

export function toReportMeta(row: DocumentRow): ReportMeta {
  return {
    id: row.id,
    kind: row.kind,
    reference: row.reference,
    status: row.status,
    generatedAt: row.generated_at ? row.generated_at.toISOString() : null,
    error: row.error,
    byteSize: row.byte_size,
  };
}

export async function listReportDocuments(sessionId: string): Promise<ReportMeta[]> {
  const db = await getDb();
  const rows = (
    await db.query<DocumentRow>(
      `select ${DOCUMENT_COLUMNS} from report_documents
        where session_id = $1
        order by case kind when 'student' then 1 when 'counsellor' then 2 when 'parent' then 3 else 4 end,
                 created_at desc`,
      [sessionId],
    )
  ).rows;
  return rows.map(toReportMeta);
}

export async function assertMayAccessReportDocument(
  actor: Actor,
  document: DocumentRow,
): Promise<void> {
  if (isAdmin(actor)) return;

  if (actor.role === 'student') {
    if (actor.studentId !== document.student_id || document.kind !== 'student') {
      throw new AuthorizationError('not_found');
    }
    return;
  }

  if (actor.role === 'parent') {
    const linked = (actor.parentStudentIds ?? []).includes(document.student_id);
    if (!linked || document.kind !== 'parent') throw new AuthorizationError('not_found');
    return;
  }

  if (isStaff(actor)) {
    assertSameOrganization(actor, document.organization_id);
    return;
  }

  throw new AuthorizationError('not_found');
}

export async function downloadReportDocument(
  actor: Actor,
  documentId: string,
): Promise<{ reference: string; bytes: Uint8Array; kind: string }> {
  const db = await getDb();
  const row = (
    await db.query<DocumentRow & { content: Uint8Array | null }>(
      `select ${DOCUMENT_COLUMNS}, content from report_documents where id = $1`,
      [documentId],
    )
  ).rows[0];

  if (!row) throw new AuthorizationError('not_found');
  await assertMayAccessReportDocument(actor, row);
  if (row.status !== 'ready' || !row.content) throw new AuthorizationError('not_found');

  const bytes = row.content instanceof Uint8Array ? row.content : new Uint8Array(row.content as never);
  return { reference: row.reference, bytes, kind: row.kind };
}

export async function findReportDocument(documentId: string): Promise<DocumentRow | null> {
  const db = await getDb();
  const row = (
    await db.query<DocumentRow>(
      `select ${DOCUMENT_COLUMNS} from report_documents where id = $1`,
      [documentId],
    )
  ).rows[0];
  return row ?? null;
}

/**
 * Creates (or reuses) the optional integrated counsellor report. It combines
 * the student profile with the latest notes and approval; it does not invent a
 * second interpretation.
 */
export async function ensureIntegratedReport(
  actor: Actor,
  sessionId: string,
): Promise<string> {
  requireCounsellor(actor);
  const db = await getDb();

  const session = (
    await db.query<{
      organization_id: string;
      student_id: string;
      status: string;
      assessment_slug: string;
    }>(
      `select s.organization_id, s.student_id, s.status, a.slug as assessment_slug
         from assessment_sessions s
         join assessment_versions av on av.id = s.assessment_version_id
         join assessments a on a.id = av.assessment_id
        where s.id = $1`,
      [sessionId],
    )
  ).rows[0];
  if (!session) throw new AuthorizationError('not_found');
  assertSameOrganization(actor, session.organization_id);

  const notes = await latestNotes(sessionId);
  if (!notes) throw new Error('Add counsellor observations before creating an integrated report.');

  const existing = (
    await db.query<{ id: string }>(
      `select id from report_documents
        where session_id = $1 and kind = 'integrated'
        order by created_at desc limit 1`,
      [sessionId],
    )
  ).rows[0];

  if (existing) return existing.id;

  const reference = `${(
    await db.query<{ reference: string }>(
      `select reference from assessment_reports where session_id = $1`,
      [sessionId],
    )
  ).rows[0]?.reference ?? 'INT'}-INT`;

  const created = (
    await db.query<{ id: string }>(
      `insert into report_documents
         (organization_id, student_id, session_id, assessment_slug, kind, reference, status,
          counsellor_id, metadata)
       values ($1,$2,$3,$4,'integrated',$5,'pending',$6,$7)
       returning id`,
      [
        session.organization_id,
        session.student_id,
        sessionId,
        session.assessment_slug,
        reference,
        actor.userId,
        JSON.stringify({ notesVersion: notes.version }),
      ],
    )
  ).rows[0];

  return created.id;
}

/** Loads everything a report renderer needs: scores, branding, notes, sign-off. */
export async function loadReportDataForSession(sessionId: string) {
  const payload = await buildResultPayload(sessionId);
  const [notes, approval] = await Promise.all([latestNotes(sessionId), latestApproval(sessionId)]);
  return { ...payload, notes, approval };
}
