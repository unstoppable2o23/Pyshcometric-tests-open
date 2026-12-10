/**
 * Read models for the four role dashboards.
 *
 * These functions are deliberately read-only and always take an Actor. They do
 * not reuse the reporting pipeline; a dashboard card is not a report and should
 * not be able to render one.
 */
import 'server-only';
import { getDb } from '../db/client';
import {
  assertMayAccessStudent,
  assertSameOrganization,
  AuthorizationError,
  requireAdmin,
  requireCounsellor,
  requireStaff,
  type Actor,
} from './actor';
import type {
  CounsellorApprovalView,
  CounsellorNotesView,
  ReportKind,
} from '@/lib/domain/platform';

export interface StudentAssignmentRow {
  id: string;
  title: string;
  version: number;
  status: string;
  expiresAt: Date | null;
  createdAt: Date;
}

export interface StudentResultRow {
  sessionId: string;
  title: string;
  status: string;
  submittedAt: Date | null;
  reference: string | null;
  documents: { id: string; kind: ReportKind; reference: string; status: string }[];
}

export interface StudentDashboard {
  studentId: string;
  displayName: string;
  grade: number | null;
  organizationName: string | null;
  assignments: StudentAssignmentRow[];
  results: StudentResultRow[];
}

export async function loadStudentDashboard(actor: Actor): Promise<StudentDashboard> {
  if (actor.role !== 'student' || !actor.studentId) throw new AuthorizationError('forbidden');
  assertMayAccessStudent(actor, actor.studentId);

  const db = await getDb();
  const student = (
    await db.query<{ id: string; display_name: string; grade: number | null; organization_name: string | null }>(
      `select s.id, s.display_name, s.grade, o.name as organization_name
         from students s left join organizations o on o.id = s.organization_id
        where s.id = $1`,
      [actor.studentId],
    )
  ).rows[0];
  if (!student) throw new AuthorizationError('not_found');

  const assignments = (
    await db.query<{
      id: string;
      title: string;
      version: number;
      status: string;
      expires_at: Date | null;
      created_at: Date;
    }>(
      `select a.id, ass.title, av.version, a.status, a.expires_at, a.created_at
         from assessment_assignments a
         join assessment_versions av on av.id = a.assessment_version_id
         join assessments ass on ass.id = av.assessment_id
        where a.student_id = $1 and a.revoked_at is null
        order by a.created_at desc`,
      [actor.studentId],
    )
  ).rows.map((row) => ({
    id: row.id,
    title: row.title,
    version: row.version,
    status: row.status,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  }));

  const sessionRows = (
    await db.query<{
      id: string;
      title: string;
      status: string;
      submitted_at: Date | null;
      reference: string | null;
    }>(
      `select s.id, ass.title, s.status, s.submitted_at, r.reference
         from assessment_sessions s
         join assessment_versions av on av.id = s.assessment_version_id
         join assessments ass on ass.id = av.assessment_id
         left join assessment_reports r on r.session_id = s.id
        where s.student_id = $1
        order by s.started_at desc`,
      [actor.studentId],
    )
  ).rows;

  const documents = (
    await db.query<{ id: string; session_id: string; kind: ReportKind; reference: string; status: string }>(
      `select id, session_id, kind, reference, status
         from report_documents
        where student_id = $1 and kind = 'student'
        order by created_at desc`,
      [actor.studentId],
    )
  ).rows;

  const bySession = new Map<string, StudentResultRow['documents']>();
  for (const document of documents) {
    const list = bySession.get(document.session_id) ?? [];
    list.push({
      id: document.id,
      kind: document.kind,
      reference: document.reference,
      status: document.status,
    });
    bySession.set(document.session_id, list);
  }

  return {
    studentId: student.id,
    displayName: student.display_name,
    grade: student.grade,
    organizationName: student.organization_name,
    assignments,
    results: sessionRows.map((row) => ({
      sessionId: row.id,
      title: row.title,
      status: row.status,
      submittedAt: row.submitted_at,
      reference: row.reference,
      documents: bySession.get(row.id) ?? [],
    })),
  };
}

/* -------------------------------------------------------------------------- */
/* Counsellor                                                                  */
/* -------------------------------------------------------------------------- */

export interface CounsellorAttemptRow {
  sessionId: string;
  studentName: string;
  grade: number | null;
  title: string;
  status: string;
  submittedAt: Date | null;
  reference: string | null;
  notesVersion: number | null;
  notesUpdatedAt: Date | null;
  approvalStatus: string | null;
  notes: CounsellorNotesView | null;
  approval: CounsellorApprovalView | null;
  documents: { id: string; kind: ReportKind; reference: string; status: string }[];
}

export interface CounsellorDashboard {
  organizationName: string | null;
  students: number;
  openAssignments: number;
  completedAttempts: number;
  pendingNotes: number;
  attempts: CounsellorAttemptRow[];
}

export async function loadCounsellorDashboard(actor: Actor): Promise<CounsellorDashboard> {
  requireStaff(actor);
  const db = await getDb();

  const organizationName = actor.organizationId
    ? (
        await db.query<{ name: string }>(`select name from organizations where id = $1`, [
          actor.organizationId,
        ])
      ).rows[0]?.name ?? null
    : null;

  const counts = (
    await db.query<{
      students: number;
      open_assignments: number;
      completed_attempts: number;
      pending_notes: number;
    }>(
      `select
         (select count(*)::int from students where organization_id = $1 and is_active) as students,
         (select count(*)::int from assessment_assignments
           where organization_id = $1 and status in ('assigned','in_progress') and revoked_at is null) as open_assignments,
         (select count(*)::int from assessment_sessions
           where organization_id = $1 and status in ('submitted','expired')) as completed_attempts,
         (select count(*)::int from assessment_sessions s
           where s.organization_id = $1 and s.status in ('submitted','expired')
             and not exists (select 1 from counsellor_notes n where n.session_id = s.id)) as pending_notes`,
      [actor.organizationId],
    )
  ).rows[0];

  const attempts = (
    await db.query<{
      session_id: string;
      student_name: string;
      grade: number | null;
      title: string;
      status: string;
      submitted_at: Date | null;
      reference: string | null;
      notes_version: number | null;
      notes_updated_at: Date | null;
      approval_status: string | null;
      notes_id: string | null;
      notes_counsellor_id: string | null;
      notes_counsellor_name: string | null;
      notes_initial: string | null;
      notes_discussion: string | null;
      notes_parent_feedback: string | null;
      notes_academic: string | null;
      notes_strengths: string | null;
      notes_exploration: string | null;
      notes_recommendations: string | null;
      notes_follow_up: string | null;
      notes_conclusion: string | null;
      approval_id: string | null;
      approval_counsellor_id: string | null;
      approval_counsellor_name: string | null;
      approval_notes_version: number | null;
      approval_designation: string | null;
      approval_approved_at: Date | null;
      approval_signature: string | null;
    }>(
      `select s.id as session_id, st.display_name as student_name, st.grade,
              ass.title, s.status, s.submitted_at, r.reference,
              n.version as notes_version, n.updated_at as notes_updated_at,
              n.id as notes_id, n.counsellor_id as notes_counsellor_id,
              pn.display_name as notes_counsellor_name,
              n.initial_observations as notes_initial,
              n.student_discussion as notes_discussion,
              n.parent_feedback as notes_parent_feedback,
              n.academic_background as notes_academic,
              n.additional_strengths as notes_strengths,
              n.exploration_areas as notes_exploration,
              n.recommendations as notes_recommendations,
              n.follow_up_plan as notes_follow_up,
              n.conclusion as notes_conclusion,
              ap.id as approval_id, ap.counsellor_id as approval_counsellor_id,
              pa.display_name as approval_counsellor_name,
              ap.notes_version as approval_notes_version,
              ap.designation as approval_designation,
              ap.approved_at as approval_approved_at,
              ap.signature_text as approval_signature,
              ap.status as approval_status
         from assessment_sessions s
         join students st on st.id = s.student_id
         join assessment_versions av on av.id = s.assessment_version_id
         join assessments ass on ass.id = av.assessment_id
         left join assessment_reports r on r.session_id = s.id
         left join lateral (
           select * from counsellor_notes cn
            where cn.session_id = s.id order by cn.version desc limit 1
         ) n on true
         left join profiles pn on pn.id = n.counsellor_id
         left join lateral (
           select * from counsellor_approvals ca
            where ca.session_id = s.id order by ca.created_at desc limit 1
         ) ap on true
         left join profiles pa on pa.id = ap.counsellor_id
        where s.organization_id = $1 and s.status in ('submitted','expired')
        order by s.submitted_at desc nulls last
        limit 60`,
      [actor.organizationId],
    )
  ).rows;

  const documents = (
    await db.query<{ id: string; session_id: string; kind: ReportKind; reference: string; status: string }>(
      `select id, session_id, kind, reference, status
         from report_documents
        where organization_id = $1
        order by created_at desc`,
      [actor.organizationId],
    )
  ).rows;
  const bySession = new Map<string, CounsellorAttemptRow['documents']>();
  for (const document of documents) {
    const list = bySession.get(document.session_id) ?? [];
    list.push(document);
    bySession.set(document.session_id, list);
  }

  return {
    organizationName,
    students: counts?.students ?? 0,
    openAssignments: counts?.open_assignments ?? 0,
    completedAttempts: counts?.completed_attempts ?? 0,
    pendingNotes: counts?.pending_notes ?? 0,
    attempts: attempts.map((row) => ({
      sessionId: row.session_id,
      studentName: row.student_name,
      grade: row.grade,
      title: row.title,
      status: row.status,
      submittedAt: row.submitted_at,
      reference: row.reference,
      notesVersion: row.notes_version,
      notesUpdatedAt: row.notes_updated_at,
      approvalStatus: row.approval_status,
      notes:
        row.notes_id && row.notes_counsellor_id
          ? {
              id: row.notes_id,
              counsellorId: row.notes_counsellor_id,
              counsellorName: row.notes_counsellor_name ?? 'Counsellor',
              version: row.notes_version ?? 1,
              initialObservations: row.notes_initial ?? '',
              studentDiscussion: row.notes_discussion ?? '',
              parentFeedback: row.notes_parent_feedback ?? '',
              academicBackground: row.notes_academic ?? '',
              additionalStrengths: row.notes_strengths ?? '',
              explorationAreas: row.notes_exploration ?? '',
              recommendations: row.notes_recommendations ?? '',
              followUpPlan: row.notes_follow_up ?? '',
              conclusion: row.notes_conclusion ?? '',
              updatedAt: (row.notes_updated_at ?? new Date()).toISOString(),
            }
          : null,
      approval:
        row.approval_id && row.approval_counsellor_id
          ? {
              id: row.approval_id,
              counsellorId: row.approval_counsellor_id,
              counsellorName: row.approval_counsellor_name ?? 'Counsellor',
              notesVersion: row.approval_notes_version ?? 1,
              status: (row.approval_status as 'draft' | 'approved' | 'withdrawn' | null) ?? 'draft',
              designation: row.approval_designation,
              approvedAt: row.approval_approved_at
                ? row.approval_approved_at.toISOString()
                : null,
              signatureText: row.approval_signature,
            }
          : null,
      documents: bySession.get(row.session_id) ?? [],
    })),
  };
}

/* -------------------------------------------------------------------------- */
/* Parent                                                                      */
/* -------------------------------------------------------------------------- */

export interface ParentDocumentRow {
  id: string;
  reference: string;
  status: string;
  generatedAt: Date | null;
  kind: ReportKind;
  studentName: string;
  assessmentTitle: string;
  submittedAt: Date | null;
}

export async function loadParentDashboard(actor: Actor): Promise<{
  children: { id: string; name: string; grade: number | null; school: string | null }[];
  documents: ParentDocumentRow[];
  consents: { studentId: string; type: string; granted: boolean; grantedAt: Date }[];
}> {
  if (actor.role !== 'parent') throw new AuthorizationError('forbidden');
  const studentIds = actor.parentStudentIds ?? [];
  if (studentIds.length === 0) return { children: [], documents: [], consents: [] };

  const db = await getDb();
  const children = (
    await db.query<{ id: string; name: string; grade: number | null; school: string | null }>(
      `select s.id, s.display_name as name, s.grade, o.name as school
         from students s
         join parent_students ps on ps.student_id = s.id and ps.is_active
         left join organizations o on o.id = s.organization_id
        where ps.parent_user_id = $1
        order by s.display_name`,
      [actor.userId],
    )
  ).rows;

  const documents = (
    await db.query<{
      id: string;
      reference: string;
      status: string;
      generated_at: Date | null;
      kind: ReportKind;
      student_name: string;
      assessment_title: string;
      submitted_at: Date | null;
    }>(
      `select rd.id, rd.reference, rd.status, rd.generated_at, rd.kind,
              st.display_name as student_name, ass.title as assessment_title, s.submitted_at
         from report_documents rd
         join students st on st.id = rd.student_id
         join assessment_sessions s on s.id = rd.session_id
         join assessment_versions av on av.id = s.assessment_version_id
         join assessments ass on ass.id = av.assessment_id
        where rd.student_id = any($1::uuid[]) and rd.kind = 'parent'
        order by s.submitted_at desc nulls last`,
      [studentIds],
    )
  ).rows;

  const consents = (
    await db.query<{ student_id: string; consent_type: string; granted: boolean; granted_at: Date }>(
      `select student_id, consent_type, granted, granted_at
         from consent_records
        where student_id = any($1::uuid[])
        order by granted_at desc`,
      [studentIds],
    )
  ).rows;

  return {
    children,
    documents: documents.map((row) => ({
      id: row.id,
      reference: row.reference,
      status: row.status,
      generatedAt: row.generated_at,
      kind: row.kind,
      studentName: row.student_name,
      assessmentTitle: row.assessment_title,
      submittedAt: row.submitted_at,
    })),
    consents: consents.map((row) => ({
      studentId: row.student_id,
      type: row.consent_type,
      granted: row.granted,
      grantedAt: row.granted_at,
    })),
  };
}

/* -------------------------------------------------------------------------- */
/* Admin                                                                       */
/* -------------------------------------------------------------------------- */

export interface InstitutionSettingsRow {
  organizationId: string;
  organizationName: string;
  institutionName: string | null;
  address: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  website: string | null;
  primaryColor: string;
  accentColor: string;
  reportCoverTitle: string | null;
  footerText: string | null;
  confidentialityText: string | null;
  counsellorDesignation: string | null;
  authorisedSignatory: string | null;
  templateVersion: number;
  assessmentRetentionMonths: number;
  reportRetentionMonths: number;
}

export interface AdminDashboard {
  counts: {
    organizations: number;
    students: number;
    staff: number;
    assessments: number;
    questions: number;
    sessions: number;
    documents: number;
  };
  institutions: InstitutionSettingsRow[];
  catalogue: { slug: string; title: string; version: number; questions: number; status: string }[];
  recentAudit: { action: string; entityType: string; createdAt: Date; actorRole: string | null }[];
}

export async function loadAdminDashboard(actor: Actor): Promise<AdminDashboard> {
  requireAdmin(actor);
  const db = await getDb();

  const counts = (
    await db.query<{
      organizations: number;
      students: number;
      staff: number;
      assessments: number;
      questions: number;
      sessions: number;
      documents: number;
    }>(
      `select
         (select count(*)::int from organizations where is_active) as organizations,
         (select count(*)::int from students where is_active) as students,
         (select count(*)::int from profiles where is_active and role in ('teacher','counsellor','admin')) as staff,
         (select count(*)::int from assessments where is_active) as assessments,
         (select count(*)::int from questions where is_active) as questions,
         (select count(*)::int from assessment_sessions) as sessions,
         (select count(*)::int from report_documents) as documents`,
    )
  ).rows[0];

  const institutions = (
    await db.query<{
      organization_id: string;
      organization_name: string;
      institution_name: string | null;
      address: string | null;
      contact_email: string | null;
      contact_phone: string | null;
      website: string | null;
      primary_color: string | null;
      accent_color: string | null;
      report_cover_title: string | null;
      footer_text: string | null;
      confidentiality_text: string | null;
      counsellor_designation: string | null;
      authorised_signatory: string | null;
      template_version: number | null;
      assessment_retention_months: number | null;
      report_retention_months: number | null;
    }>(
      `select o.id as organization_id, o.name as organization_name,
              ib.institution_name, ib.address, ib.contact_email, ib.contact_phone, ib.website,
              ib.primary_color, ib.accent_color, ib.report_cover_title, ib.footer_text,
              ib.confidentiality_text, ib.counsellor_designation, ib.authorised_signatory,
              ib.template_version,
              drs.assessment_retention_months, drs.report_retention_months
         from organizations o
         left join institution_branding ib on ib.organization_id = o.id
         left join data_retention_settings drs on drs.organization_id = o.id
        where o.is_active
        order by lower(o.name)`,
    )
  ).rows;

  const catalogue = (
    await db.query<{
      slug: string;
      title: string;
      version: number;
      questions: number;
      status: string;
    }>(
      `select a.slug, a.title, av.version, av.question_count as questions, av.status
         from assessments a
         join assessment_versions av on av.assessment_id = a.id
        where av.status = 'published'
        order by a.slug`,
    )
  ).rows;

  const recentAudit = (
    await db.query<{ action: string; entity_type: string; created_at: Date; actor_role: string | null }>(
      `select action, entity_type, created_at, actor_role::text as actor_role
         from audit_logs
        order by created_at desc
        limit 20`,
    )
  ).rows;

  return {
    counts: counts ?? {
      organizations: 0,
      students: 0,
      staff: 0,
      assessments: 0,
      questions: 0,
      sessions: 0,
      documents: 0,
    },
    institutions: institutions.map((row) => ({
      organizationId: row.organization_id,
      organizationName: row.organization_name,
      institutionName: row.institution_name,
      address: row.address,
      contactEmail: row.contact_email,
      contactPhone: row.contact_phone,
      website: row.website,
      primaryColor: row.primary_color ?? '#172554',
      accentColor: row.accent_color ?? '#0F766E',
      reportCoverTitle: row.report_cover_title,
      footerText: row.footer_text,
      confidentialityText: row.confidentiality_text,
      counsellorDesignation: row.counsellor_designation,
      authorisedSignatory: row.authorised_signatory,
      templateVersion: row.template_version ?? 1,
      assessmentRetentionMonths: row.assessment_retention_months ?? 84,
      reportRetentionMonths: row.report_retention_months ?? 84,
    })),
    catalogue,
    recentAudit: recentAudit.map((row) => ({
      action: row.action,
      entityType: row.entity_type,
      createdAt: row.created_at,
      actorRole: row.actor_role,
    })),
  };
}

/** Used by a dashboard link to check the actor before showing a single attempt. */
export async function assertCounsellorMayViewSession(actor: Actor, sessionId: string): Promise<void> {
  requireCounsellor(actor);
  const db = await getDb();
  const row = (
    await db.query<{ organization_id: string; student_id: string }>(
      `select organization_id, student_id from assessment_sessions where id = $1`,
      [sessionId],
    )
  ).rows[0];
  if (!row) throw new AuthorizationError('not_found');
  assertSameOrganization(actor, row.organization_id);
  assertMayAccessStudent(actor, row.student_id);
}
