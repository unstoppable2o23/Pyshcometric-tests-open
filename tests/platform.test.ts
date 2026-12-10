/**
 * Platform-wide checks.
 *
 * The pure tests guard the promises the product makes: nine fixed assessments,
 * exactly 809 authored questions, deterministic narrative output and no
 * population-norm language. The database tests guard the audience boundary on
 * report documents and the human-only counselling workflow.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ensureDatabase } from './helpers/db';
import { getDb } from '@/server/db/client';
import { hashToken } from '@/server/auth/tokens';
import {
  ASSESSMENTS,
  EXPECTED_QUESTION_COUNTS,
  TOTAL_QUESTION_COUNT,
  assertAssessmentCatalogue,
  buildAssessmentQuestions,
  derivePersonalityCode,
  profilesFor,
} from '@/server/content/platform';
import {
  buildPlatformInterpretation,
  matchProfileDefinitions,
} from '@/lib/scoring/platform-interpret';
import {
  approveCounsellorReport,
  downloadReportDocument,
  ensureIntegratedReport,
  latestApproval,
  latestNotes,
  listReportDocuments,
  saveCounsellorNotes,
  withdrawApproval,
} from '@/server/dal/reports';
import { AuthorizationError, type Actor } from '@/server/dal/actor';
import {
  saveAnswers,
  startAttempt,
  submitAttempt,
} from '@/server/dal/attempts';
import type { DimensionScore, SavedAnswer } from '@/lib/domain/types';
import type { ProfileMatch } from '@/lib/domain/platform';

/* -------------------------------------------------------------------------- */
/* Catalogue and content                                                       */
/* -------------------------------------------------------------------------- */

describe('assessment catalogue', () => {
  it('contains the nine specified assessments and exactly 809 questions', () => {
    expect(() => assertAssessmentCatalogue()).not.toThrow();
    expect(ASSESSMENTS).toHaveLength(9);
    expect(TOTAL_QUESTION_COUNT).toBe(809);

    let composed = 0;
    for (const assessment of ASSESSMENTS) {
      const expected = EXPECTED_QUESTION_COUNTS[assessment.slug];
      const bank = buildAssessmentQuestions(assessment.slug);
      expect(bank).toHaveLength(expected);
      expect(bank.every((q) => q.options.length >= 2)).toBe(true);
      composed += bank.length;
    }
    expect(composed).toBe(TOTAL_QUESTION_COUNT);
  });

  it('publishes Stream Selector and Ideal Career profiles', () => {
    expect(profilesFor('stream-selector')).toHaveLength(7);
    expect(profilesFor('ideal-career').length).toBeGreaterThan(100);
    for (const profile of profilesFor('ideal-career')) {
      expect(Object.values(profile.dimensionWeights).some((weight) => weight > 0)).toBe(true);
    }
  });

  it('uses no runtime generation: the same slug always composes the same bank', () => {
    const first = buildAssessmentQuestions('multi-dimensional-psychometric');
    const second = buildAssessmentQuestions('multi-dimensional-psychometric');
    expect(second).toEqual(first);
  });
});

/* -------------------------------------------------------------------------- */
/* Deterministic interpretation                                                */
/* -------------------------------------------------------------------------- */

const dimension = (key: string, label: string, score: number, rank: number): DimensionScore => ({
  key,
  label,
  kind: 'interest',
  description: '',
  rawScore: score,
  maxRawScore: 100,
  normalizedScore: score,
  itemsAnswered: 10,
  itemsTotal: 10,
  rank,
});

const match = (key: string, label: string, fitScore: number): ProfileMatch => ({
  key,
  label,
  kind: 'stream',
  fitScore,
  band: 3,
  summary: `${label} summary.`,
  subjects: ['Subject A', 'Subject B'],
  activities: ['Try a small project.'],
  pathways: ['A related pathway.'],
  contributingDimensions: ['Analytical interest (80/100, weight 1)'],
  contributingDimensionKeys: ['analytical'],
});

function interpretationFixture() {
  const dimensions = [
    dimension('analytical', 'Analytical interest', 82, 1),
    dimension('creative', 'Creative interest', 61, 2),
    dimension('vocational', 'Practical interest', 34, 3),
  ];
  const guidance: Record<string, ReturnType<typeof guide>> = {
    analytical: guide('Analytical interest'),
    creative: guide('Creative interest'),
    vocational: guide('Practical interest'),
  };

  return {
    assessmentTitle: 'Sample Assessment',
    assessmentShortTitle: 'Sample',
    category: 'Guidance',
    recommendationLabel: 'streams to explore',
    studentDisplayName: 'Aarav Sharma',
    grade: 10,
    answeredQuestions: 30,
    totalQuestions: 30,
    completedInSeconds: 900,
    dimensions,
    matches: [match('stream:mpc', 'MPC', 78), match('stream:humanities', 'Humanities', 66)],
    guidance,
    limitations: 'Exploratory only.',
  };
}

function guide(label: string) {
  return {
    measures: `How much ${label} matters.`,
    high: `${label} is a strong preference.`,
    moderate: `${label} is a moderate preference.`,
    low: `${label} is not a current preference.`,
    behaviouralIndicators: ['indicator'],
    strengths: ['strength'],
    developmentAreas: ['development'],
    academicImplications: `Choose subjects that use ${label}.`,
    careerImplications: `Careers that use ${label} are worth testing.`,
    activities: ['Activity one.', 'Activity two.'],
    discussionQuestions: [`What draws you to ${label}?`],
  };
}

describe('platform interpretation', () => {
  it('is deterministic for identical input', () => {
    const first = buildPlatformInterpretation(interpretationFixture());
    const second = buildPlatformInterpretation(interpretationFixture());
    expect(second).toEqual(first);
  });

  it('cites the student’s own scores and refuses a population comparison', () => {
    const narrative = buildPlatformInterpretation(interpretationFixture());
    const joined = narrative.interpretation.join(' ');

    expect(joined).toContain('82%');
    expect(joined).toMatch(/no population norm group/i);
    expect(joined).toMatch(/not evidence that this student is ahead of or behind anyone else/i);
    expect(narrative.strongestDimensions).toHaveLength(3);
    expect(narrative.developmentDimensions).toHaveLength(2);
    expect(narrative.actionPlan).toHaveLength(3);
  });

  it('sorts profile matches by weighted fit and keeps the rationale', () => {
    const dims = [
      dimension('analytical', 'Analytical', 90, 1),
      dimension('creative', 'Creative', 20, 2),
    ];
    const matches = matchProfileDefinitions(
      [
        {
          key: 'analytical-heavy',
          label: 'Analytical heavy',
          kind: 'career',
          summary: '',
          dimensionWeights: { analytical: 3, creative: 1 },
          subjects: [],
          activities: [],
          pathways: [],
        },
        {
          key: 'even',
          label: 'Even',
          kind: 'career',
          summary: '',
          dimensionWeights: { analytical: 1, creative: 1 },
          subjects: [],
          activities: [],
          pathways: [],
        },
      ],
      dims,
      () => 2,
    );

    // (90*3 + 20) / 4 = 72.5 ; (90 + 20) / 2 = 55
    expect(matches[0].label).toBe('Analytical heavy');
    expect(matches[0].fitScore).toBe(72.5);
    expect(matches[1].fitScore).toBe(55);
    expect(matches[0].contributingDimensionKeys[0]).toBe('analytical');
  });

  it('derives a tentative personality code without forcing a midpoint letter', () => {
    const letters = derivePersonalityCode([
      { key: 'extraversion', normalizedScore: 80 },
      { key: 'sensing', normalizedScore: 20 },
      { key: 'thinking', normalizedScore: 50 },
      { key: 'judging', normalizedScore: 90 },
    ]);
    expect(letters.code).toBe('ENXJ');
    expect(letters.clarity).toBe('mixed');

    const strong = derivePersonalityCode([
      { key: 'extraversion', normalizedScore: 80 },
      { key: 'sensing', normalizedScore: 80 },
      { key: 'thinking', normalizedScore: 80 },
      { key: 'judging', normalizedScore: 80 },
    ]);
    expect(strong.code).toBe('ESTJ');
    expect(strong.clarity).toBe('clear');
  });
});

/* -------------------------------------------------------------------------- */
/* Report documents and counsellor workflow                                    */
/* -------------------------------------------------------------------------- */

let studentId: string;
let orgId: string;
let versionId: string;
let teacherUserId: string;
let counsellorId: string;
let adminId: string;

let studentActor: Actor;
let counsellorActor: Actor;

const NOTES = {
  initialObservations: 'Observed during a scheduled feedback conversation.',
  studentDiscussion: 'Student linked the analytical score to a robotics project.',
  parentFeedback: 'Parent asked about subject combinations, not a fixed decision.',
  academicBackground: 'Consistent performance in mathematics and computer science.',
  additionalStrengths: 'Patient with debugging and explains work clearly.',
  explorationAreas: 'Interview one engineer and compare two course routes.',
  recommendations: 'Keep options open until the next term report.',
  followUpPlan: 'Review again after six months or the next assessment window.',
  conclusion: 'Exploratory findings only; no placement or eligibility decision.',
};

function answerAllValid(
  questions: { id: string; type: string; options: { id: string }[] }[],
): SavedAnswer[] {
  return questions.map((q) => ({
    questionId: q.id,
    value: q.type === 'likert' ? '4' : (q.options[0]?.id ?? ''),
  }));
}

beforeAll(async () => {
  await ensureDatabase();
  const db = await getDb();

  const student = (
    await db.query<{ user_id: string; student_id: string; org: string }>(
      `select p.id as user_id, s.id as student_id, s.organization_id as org
         from profiles p join students s on s.user_id = p.id
        where p.email = 'student@psychometric.local'`,
    )
  ).rows[0];
  studentId = student.student_id;
  orgId = student.org;
  studentActor = {
    userId: student.user_id,
    role: 'student',
    organizationId: orgId,
    displayName: 'Aarav Sharma',
    studentId,
  };

  const counsellor = (
    await db.query<{ id: string }>(
      `select id from profiles where role = 'counsellor' and organization_id = $1 limit 1`,
      [orgId],
    )
  ).rows[0];
  counsellorId = counsellor.id;
  counsellorActor = {
    userId: counsellorId,
    role: 'counsellor',
    organizationId: orgId,
    displayName: 'Counsellor',
    studentId: null,
  };

  teacherUserId = (
    await db.query<{ id: string }>(
      `select id from profiles where role = 'teacher' and organization_id = $1 limit 1`,
      [orgId],
    )
  ).rows[0].id;
  adminId = (await db.query<{ id: string }>(`select id from profiles where role = 'admin' limit 1`)).rows[0].id;

  versionId = (
    await db.query<{ id: string }>(
      `select av.id from assessment_versions av
         join assessments a on a.id = av.assessment_id
        where a.slug = 'stream-selector' and av.status = 'published'`,
    )
  ).rows[0].id;
});

let sessionId: string;

/** A scored Stream Selector attempt with three placeholder report artefacts. */
async function prepareSubmittedAttempt(): Promise<void> {
  const db = await getDb();
  await db.query(
    `update assessment_assignments set revoked_at = now(), status = 'revoked'
      where student_id = $1 and status in ('assigned','in_progress')`,
    [studentId],
  );

  const raw = `platform-token-${crypto.randomUUID()}`;
  await db.query(
    `insert into assessment_assignments
       (organization_id, student_id, assessment_version_id, token_hash, token_hint,
        max_attempts, expires_at, created_by)
     values ($1,$2,$3,$4,'pltf',2, now() + interval '1 day', $5)`,
    [orgId, studentId, versionId, hashToken(raw), teacherUserId],
  );

  const attempt = await startAttempt(studentActor, raw);
  await saveAnswers(studentActor, attempt.sessionId, answerAllValid(attempt.questions));
  await submitAttempt(studentActor, attempt.sessionId);
  sessionId = attempt.sessionId;

  // Rendering a PDF is exercised by the demo script; authorisation only needs a
  // ready artefact, so store a small placeholder payload directly.
  await db.query(
    `update report_documents
        set status = 'ready', content = $2, byte_size = $3, generated_at = now()
      where session_id = $1`,
    [sessionId, new Uint8Array([37, 80, 68, 70]), 4],
  );
}

async function documentsByKind() {
  const documents = await listReportDocuments(sessionId);
  return new Map(documents.map((document) => [document.kind, document]));
}

describe('report document authorisation', () => {
  beforeEach(prepareSubmittedAttempt);

  it('creates one artefact per audience', async () => {
    const documents = await documentsByKind();
    expect([...documents.keys()].sort()).toEqual(['counsellor', 'parent', 'student']);
    for (const document of documents.values()) expect(document.status).toBe('ready');
  });

  it('lets a student download only the student copy', async () => {
    const documents = await documentsByKind();
    const student = await downloadReportDocument(studentActor, documents.get('student')!.id);
    expect(student.kind).toBe('student');
    expect([...student.bytes]).toEqual([37, 80, 68, 70]);

    await expect(downloadReportDocument(studentActor, documents.get('counsellor')!.id)).rejects.toBeInstanceOf(
      AuthorizationError,
    );
    await expect(downloadReportDocument(studentActor, documents.get('parent')!.id)).rejects.toBeInstanceOf(
      AuthorizationError,
    );
  });

  it('lets a parent download only a linked child’s parent copy', async () => {
    const documents = await documentsByKind();
    const parent: Actor = {
      userId: 'parent-placeholder',
      role: 'parent',
      organizationId: orgId,
      displayName: 'Parent',
      studentId: null,
      parentStudentIds: [studentId],
    };

    const own = await downloadReportDocument(parent, documents.get('parent')!.id);
    expect(own.kind).toBe('parent');
    await expect(downloadReportDocument(parent, documents.get('student')!.id)).rejects.toBeInstanceOf(
      AuthorizationError,
    );

    const unlinked: Actor = { ...parent, parentStudentIds: [] };
    await expect(downloadReportDocument(unlinked, documents.get('parent')!.id)).rejects.toBeInstanceOf(
      AuthorizationError,
    );
  });

  it('scopes staff to their organisation and lets an admin read everything', async () => {
    const documents = await documentsByKind();
    const teacher: Actor = {
      userId: teacherUserId,
      role: 'teacher',
      organizationId: orgId,
      displayName: 'Teacher',
      studentId: null,
    };
    for (const document of documents.values()) {
      await expect(downloadReportDocument(teacher, document.id)).resolves.toMatchObject({ kind: document.kind });
    }

    const outsider: Actor = { ...teacher, organizationId: '11111111-1111-1111-1111-111111111111' };
    await expect(
      downloadReportDocument(outsider, documents.get('student')!.id),
    ).rejects.toBeInstanceOf(AuthorizationError);

    const admin: Actor = {
      userId: adminId,
      role: 'admin',
      organizationId: null,
      displayName: 'Administrator',
      studentId: null,
    };
    await expect(downloadReportDocument(admin, documents.get('counsellor')!.id)).resolves.toMatchObject({
      kind: 'counsellor',
    });
  });
});

describe('counsellor workflow', () => {
  beforeEach(prepareSubmittedAttempt);

  it('versions notes and refuses non-counsellors', async () => {
    const teacher: Actor = {
      userId: teacherUserId,
      role: 'teacher',
      organizationId: orgId,
      displayName: 'Teacher',
      studentId: null,
    };
    await expect(saveCounsellorNotes(teacher, sessionId, NOTES)).rejects.toBeInstanceOf(AuthorizationError);

    const first = await saveCounsellorNotes(counsellorActor, sessionId, NOTES);
    expect(first.version).toBe(1);
    expect(first.initialObservations).toBe(NOTES.initialObservations);

    const second = await saveCounsellorNotes(counsellorActor, sessionId, {
      ...NOTES,
      conclusion: 'Updated conclusion after a second conversation.',
    });
    expect(second.version).toBe(2);

    const latest = await latestNotes(sessionId);
    expect(latest?.version).toBe(2);
    expect(latest?.conclusion).toBe('Updated conclusion after a second conversation.');
  });

  it('approves only a notes version the counsellor actually authored, and can withdraw', async () => {
    const notes = await saveCounsellorNotes(counsellorActor, sessionId, NOTES);

    await expect(
      approveCounsellorReport(counsellorActor, sessionId, {
        notesVersion: notes.version + 1,
        designation: 'School Counsellor',
        signatureText: 'Counsellor',
      }),
    ).rejects.toBeInstanceOf(AuthorizationError);

    const approval = await approveCounsellorReport(counsellorActor, sessionId, {
      notesVersion: notes.version,
      designation: 'School Counsellor',
      signatureText: 'Counsellor',
    });
    expect(approval.status).toBe('approved');
    expect(approval.notesVersion).toBe(notes.version);

    await withdrawApproval(counsellorActor, sessionId);
    expect((await latestApproval(sessionId))?.status).toBe('withdrawn');
  });

  it('creates the optional integrated report only after notes exist', async () => {
    await expect(ensureIntegratedReport(counsellorActor, sessionId)).rejects.toThrow(/observations/i);

    await saveCounsellorNotes(counsellorActor, sessionId, NOTES);
    const first = await ensureIntegratedReport(counsellorActor, sessionId);
    const second = await ensureIntegratedReport(counsellorActor, sessionId);
    expect(second).toBe(first);

    const documents = await documentsByKind();
    expect(documents.has('integrated')).toBe(true);

    const db = await getDb();
    await db.query(
      `update report_documents set status = 'ready', content = $2, byte_size = 4, generated_at = now()
        where id = $1`,
      [first, new Uint8Array([37, 80, 68, 70])],
    );
    await expect(downloadReportDocument(counsellorActor, first)).resolves.toMatchObject({ kind: 'integrated' });
  });
});
