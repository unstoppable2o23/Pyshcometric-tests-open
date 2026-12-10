/**
 * Development and demonstration seed.
 *
 * Idempotent: assessments are keyed by slug, versions by a content hash, and
 * people by their email address. Re-running does not duplicate the catalogue and
 * does not mutate a published version in place: changed content produces a new
 * version so historical attempts stay reproducible.
 *
 * What it creates:
 *   * one institution, branding, retention policy and consent records;
 *   * administrator, counsellor, teacher, student and parent accounts;
 *   * all nine assessments with their exact question counts (809 in total);
 *   * every match profile, including the 128-occupation career database;
 *   * interpretation templates for every dimension and band;
 *   * one development assignment per assessment, printed on completion.
 */
import { createHash } from 'node:crypto';
import { getDb } from './client';
import {
  ASSESSMENTS_WITH_PROFILES,
  EXPECTED_QUESTION_COUNTS,
  TOTAL_QUESTION_COUNT,
  assertAssessmentCatalogue,
  buildAssessmentQuestions,
} from '../content/platform';
import { CAREERS } from '../content/platform/careers';
import { generateAssessmentToken, hashToken, tokenHint } from '../auth/tokens';
import { generateInviteToken, hashInviteToken, hashPassword, inviteHint } from '../auth/passwords';
import { appUrl } from '../env';

const baseUrl = (): string => appUrl();

function seedPassword(envName: string, devDefault: string): string {
  const fromEnv = process.env[envName];
  if (fromEnv && fromEnv.length >= 12) return fromEnv;
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`${envName} must be set (>= 12 chars) when seeding a production database.`);
  }
  return devDefault;
}

export const DEV_TEACHER_PASSWORD = seedPassword('SEED_TEACHER_PASSWORD', 'Greenfield#2026');
export const DEV_ADMIN_PASSWORD = seedPassword('SEED_ADMIN_PASSWORD', 'Beacon#Admin2026');
export const DEV_COUNSELLOR_PASSWORD = seedPassword('SEED_COUNSELLOR_PASSWORD', 'Counsel#2026');
export const DEV_PARENT_PASSWORD = seedPassword('SEED_PARENT_PASSWORD', 'Parent#2026');
export const DEV_STUDENT_PASSWORD = seedPassword('SEED_STUDENT_PASSWORD', 'Student#2026');

/** Deterministic UUID so re-seeding does not orphan stored response values. */
function stableUuid(seed: string): string {
  const hex = createHash('sha256').update(seed).digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `5${hex.slice(13, 16)}`,
    ((parseInt(hex.slice(16, 17), 16) & 0x3) | 0x8).toString(16) + hex.slice(17, 20),
    hex.slice(20, 32),
  ].join('-');
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function json(value: unknown): string {
  return JSON.stringify(value);
}

/** Stable token for a development assignment, or null when not configured. */
function demoAssignmentToken(slug: string): string | null {
  const envName = `SEED_ASSIGNMENT_TOKEN_${slug.toUpperCase().replace(/[^A-Z0-9]/g, '_')}`;
  const fromEnv = process.env[envName] ?? (slug === 'stream-selector' ? process.env.SEED_ASSIGNMENT_TOKEN : undefined);
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  if (process.env.NODE_ENV === 'production') return null;
  return `dev-${slug}-assignment-token-2026`;
}

interface SummaryAssignment {
  slug: string;
  title: string;
  token: string;
}

export async function seed(): Promise<void> {
  const db = await getDb();

  assertAssessmentCatalogue();

  const pendingActivations: { name: string; email: string; url: string }[] = [];
  const demoAssignments: SummaryAssignment[] = [];

  await db.tx(async (tx) => {
    /* ---------------- organisation and people ---------------- */

    const org = (
      await tx.query<{ id: string }>(
        `insert into organizations (name, slug, kind, contact_email, city, state)
         values ('Greenfield Vidyalaya', 'greenfield-vidyalaya', 'school', 'office@greenfield.example', 'Pune', 'Maharashtra')
         on conflict (slug) do update set name = excluded.name, contact_email = excluded.contact_email
         returning id`,
      )
    ).rows[0];

    const people = [
      { email: 'admin@psychometric.local', role: 'admin', name: 'Platform Admin', grade: null, password: DEV_ADMIN_PASSWORD },
      { email: 'counsellor@psychometric.local', role: 'counsellor', name: 'Sana Qureshi', grade: null, password: DEV_COUNSELLOR_PASSWORD },
      { email: 'parent@psychometric.local', role: 'parent', name: 'Priya Sharma', grade: null, password: DEV_PARENT_PASSWORD },
      { email: 'student@psychometric.local', role: 'student', name: 'Aarav Sharma', grade: 9, password: DEV_STUDENT_PASSWORD },
    ] as const;

    const userIds: Record<string, string> = {};

    for (const person of people) {
      const uid = stableUuid(`user:${person.email}`);
      userIds[person.email] = uid;

      await tx.query(
        `insert into auth.users (id, email, email_confirmed_at)
         values ($1, $2, now())
         on conflict (id) do update set email = excluded.email`,
        [uid, person.email],
      );

      await tx.query(
        `insert into profiles (id, role, display_name, email, organization_id, grade)
         values ($1, $2, $3, $4, $5, $6)
         on conflict (id) do update
           set display_name = excluded.display_name, role = excluded.role,
               organization_id = excluded.organization_id, grade = excluded.grade,
               email = excluded.email, is_active = true`,
        [uid, person.role, person.name, person.email, org.id, person.grade],
      );

      const hashed = await hashPassword(person.password);
      await tx.query(
        `insert into auth_credentials
           (user_id, password_hash, password_salt, hash_n, hash_r, hash_p, last_sign_in_at)
         values ($1, $2, $3, $4, $5, $6, now())
         on conflict (user_id) do update
           set password_hash = excluded.password_hash, password_salt = excluded.password_salt,
               hash_n = excluded.hash_n, hash_r = excluded.hash_r, hash_p = excluded.hash_p,
               failed_attempts = 0, locked_until = null`,
        [uid, hashed.hash, hashed.salt, hashed.n, hashed.r, hashed.p],
      );
    }

    const adminUserId = userIds['admin@psychometric.local'];
    const counsellorUserId = userIds['counsellor@psychometric.local'];
    const parentUserId = userIds['parent@psychometric.local'];
    const studentUserId = userIds['student@psychometric.local'];

    /* ---------------- legacy teacher account (kept for compatibility) ---- */

    const teacherEmail = 'meera.iyer@greenfield.example';
    const teacherUserId = stableUuid(`user:${teacherEmail}`);

    await tx.query(
      `insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())
       on conflict (id) do update set email = excluded.email`,
      [teacherUserId, teacherEmail],
    );
    await tx.query(
      `insert into profiles (id, role, display_name, email, organization_id, designation)
       values ($1, 'teacher', 'Meera Iyer', $2, $3, 'Senior Teacher')
       on conflict (id) do update
         set display_name = excluded.display_name, organization_id = excluded.organization_id,
             designation = excluded.designation, is_active = true`,
      [teacherUserId, teacherEmail, org.id],
    );
    const teacherHashed = await hashPassword(DEV_TEACHER_PASSWORD);
    await tx.query(
      `insert into auth_credentials (user_id, password_hash, password_salt, hash_n, hash_r, hash_p, last_sign_in_at)
       values ($1, $2, $3, $4, $5, $6, now())
       on conflict (user_id) do update
         set password_hash = excluded.password_hash, password_salt = excluded.password_salt,
             hash_n = excluded.hash_n, hash_r = excluded.hash_r, hash_p = excluded.hash_p,
             failed_attempts = 0, locked_until = null`,
      [teacherUserId, teacherHashed.hash, teacherHashed.salt, teacherHashed.n, teacherHashed.r, teacherHashed.p],
    );
    await tx.query(
      `insert into organization_members (organization_id, user_id, role_in_org)
       values ($1, $2, 'teacher')
       on conflict (organization_id, user_id) do update set role_in_org = excluded.role_in_org`,
      [org.id, teacherUserId],
    );

    // Keep one pending activation path in the demo so the invite flow remains
    // walkable without resetting the database.
    const invitedEmail = 'anil.kulkarni@greenfield.example';
    const invitedUserId = stableUuid(`user:${invitedEmail}`);
    await tx.query(
      `insert into auth.users (id, email, email_confirmed_at) values ($1, $2, now())
       on conflict (id) do update set email = excluded.email`,
      [invitedUserId, invitedEmail],
    );
    await tx.query(
      `insert into profiles (id, role, display_name, email, organization_id)
       values ($1, 'teacher', 'Anil Kulkarni', $2, $3)
       on conflict (id) do update set display_name = excluded.display_name, organization_id = excluded.organization_id`,
      [invitedUserId, invitedEmail, org.id],
    );
    await tx.query(
      `update auth_invites set status = 'revoked' where user_id = $1 and status = 'pending'`,
      [invitedUserId],
    );
    const inviteToken = generateInviteToken();
    await tx.query(
      `insert into auth_invites (user_id, token_hash, token_hint, created_by)
       values ($1, $2, $3, $4)`,
      [invitedUserId, hashInviteToken(inviteToken), inviteHint(inviteToken), adminUserId],
    );
    pendingActivations.push({
      name: 'Anil Kulkarni',
      email: invitedEmail,
      url: `${baseUrl()}/teacher/activate/${inviteToken}`,
    });

    /* ---------------- classes and students ---------------- */

    const klass = (
      await tx.query<{ id: string }>(
        `insert into classes (organization_id, name, grade, academic_year)
         values ($1, 'Grade 9 - A', 9, '2026-27')
         on conflict (organization_id, name) do update set grade = excluded.grade
         returning id`,
        [org.id],
      )
    ).rows[0];

    const student = (
      await tx.query<{ id: string }>(
        `insert into students (organization_id, class_id, user_id, display_name, grade, external_ref, guardian_email)
         values ($1, $2, $3, 'Aarav Sharma', 9, 'GFV-9-001', 'parent@psychometric.local')
         on conflict (organization_id, external_ref) do update
           set class_id = excluded.class_id, user_id = excluded.user_id, guardian_email = excluded.guardian_email
         returning id`,
        [org.id, klass.id, studentUserId],
      )
    ).rows[0];

    const secondStudent = (
      await tx.query<{ id: string }>(
        `insert into students (organization_id, class_id, display_name, grade, external_ref, guardian_email)
         values ($1, $2, 'Rohan Verma', 10, 'GFV-10-004', 'verma.family@example.com')
         on conflict (organization_id, external_ref) do update set grade = excluded.grade
         returning id`,
        [org.id, klass.id],
      )
    ).rows[0];

    /* ---------------- parent links and consent ---------------- */

    await tx.query(
      `insert into parent_students (parent_user_id, student_id, relationship, consent_given, consent_at)
       values ($1, $2, 'mother', true, now())
       on conflict (parent_user_id, student_id) do update
         set consent_given = true, consent_at = coalesce(parent_students.consent_at, now()), is_active = true`,
      [parentUserId, student.id],
    );

    for (const [index, consentType] of ['assessment', 'parent_report', 'data_processing'].entries()) {
      await tx.query(
        `insert into consent_records (id, student_id, parent_user_id, consent_type, granted, granted_at, evidence, created_by)
         values ($1, $2, $3, $4, true, now(), $5, $3)
         on conflict (id) do update set granted = true, withdrawn_at = null`,
        [
          stableUuid(`consent:${student.id}:${consentType}:${index}`),
          student.id,
          parentUserId,
          consentType,
          'Recorded in the seeded demonstration environment.',
        ],
      );
    }

    /* ---------------- institutional branding ---------------- */

    await tx.query(
      `insert into institution_branding
         (organization_id, institution_name, address, contact_email, contact_phone, website,
          primary_color, accent_color, report_cover_title, footer_text, confidentiality_text,
          counsellor_designation, authorised_signatory, updated_by)
       values ($1, 'Greenfield Vidyalaya', 'Survey 14, Baner Road, Pune 411045', 'office@greenfield.example',
               '+91 20 4000 1000', 'https://greenfield.example', '#172554', '#0F766E',
               'Student Guidance Report', 'Greenfield Vidyalaya · Counselling and Guidance Centre',
               'Confidential. This report is intended for the student, their guardians and the school counselling team.',
               'School Counsellor', 'Dr Sana Qureshi', $2)
       on conflict (organization_id) do update
         set institution_name = excluded.institution_name, address = excluded.address,
             contact_email = excluded.contact_email, contact_phone = excluded.contact_phone,
             website = excluded.website, primary_color = excluded.primary_color,
             accent_color = excluded.accent_color, report_cover_title = excluded.report_cover_title,
             footer_text = excluded.footer_text, confidentiality_text = excluded.confidentiality_text,
             counsellor_designation = excluded.counsellor_designation,
             authorised_signatory = excluded.authorised_signatory, updated_by = excluded.updated_by`,
      [org.id, counsellorUserId],
    );

    await tx.query(
      `insert into data_retention_settings (organization_id, assessment_retention_months, report_retention_months, updated_by)
       values ($1, 84, 84, $2)
       on conflict (organization_id) do update
         set assessment_retention_months = excluded.assessment_retention_months,
             report_retention_months = excluded.report_retention_months, updated_by = excluded.updated_by`,
      [org.id, adminUserId],
    );

    /* ---------------- careers and courses ---------------- */

    for (const career of CAREERS) {
      await tx.query(
        `insert into careers
           (key, title, riasec_code, cluster, summary, courses, skills, pathways, work_environment, is_active)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, true)
         on conflict (key) do update
           set title = excluded.title, riasec_code = excluded.riasec_code,
               cluster = excluded.cluster, summary = excluded.summary, courses = excluded.courses,
               skills = excluded.skills, pathways = excluded.pathways,
               work_environment = excluded.work_environment, is_active = true`,
        [
          career.key,
          career.title,
          career.riasecCode,
          career.cluster,
          career.summary,
          json(career.courses),
          json(career.skills),
          json(career.pathways),
          career.workEnvironment,
        ],
      );
    }

    const courseNames = [...new Set(CAREERS.flatMap((career) => career.courses))].sort();
    for (const [index, name] of courseNames.entries()) {
      await tx.query(
        `insert into courses (key, name, level, description, is_active)
         values ($1, $2, 'undergraduate', $3, true)
         on conflict (key) do update set name = excluded.name, is_active = true`,
        [slugify(name) || `course-${index}`, name, 'Pathway referenced by the career guidance catalogue.'],
      );
    }

    /* ---------------- the nine assessments ---------------- */

    const profileOrder: { key: string; order: number }[] = [];
    let globalProfileOrder = 0;

    for (const assessment of ASSESSMENTS_WITH_PROFILES) {
      const expected = EXPECTED_QUESTION_COUNTS[assessment.slug];
      if (expected === undefined) throw new Error(`missing expected question count for ${assessment.slug}`);

      const questions = buildAssessmentQuestions(assessment.slug);
      if (questions.length !== expected) {
        throw new Error(`${assessment.slug}: composed ${questions.length} questions, expected ${expected}`);
      }

      const assessmentRow = (
        await tx.query<{ id: string }>(
          `insert into assessments (slug, title, summary, grade_min, grade_max, category, is_active)
           values ($1, $2, $3, $4, $5, $6, true)
           on conflict (slug) do update
             set title = excluded.title, summary = excluded.summary,
                 grade_min = excluded.grade_min, grade_max = excluded.grade_max,
                 category = excluded.category, is_active = true
           returning id`,
          [
            assessment.slug,
            assessment.title,
            assessment.summary,
            assessment.gradeMin,
            assessment.gradeMax,
            assessment.category,
          ],
        )
      ).rows[0];

      const contentHash = createHash('sha256')
        .update(
          JSON.stringify({
            dimensions: assessment.dimensions.map((dimension) => ({
              key: dimension.key,
              label: dimension.label,
              count: dimension.count,
              guidance: dimension.guidance,
            })),
            questions: questions.map((question) => ({
              key: question.key,
              dimension: question.dimension,
              type: question.type,
              prompt: question.prompt,
              reverse: question.reverseScored,
              options: question.options,
            })),
            profiles: assessment.profiles.map((profile) => ({
              key: profile.key,
              weights: profile.dimensionWeights,
            })),
          }),
        )
        .digest('hex');

      const published = (
        await tx.query<{ id: string; question_count: number; scoring_config: unknown }>(
          `select id, question_count, scoring_config from assessment_versions
            where assessment_id = $1 and status = 'published'
            limit 1`,
          [assessmentRow.id],
        )
      ).rows[0];

      const publishedHash =
        published && typeof published.scoring_config === 'object' && published.scoring_config !== null
          ? (published.scoring_config as { content_hash?: string }).content_hash
          : undefined;

      const reusable =
        published !== undefined &&
        published.question_count === questions.length &&
        publishedHash === contentHash;

      let versionId: string;
      let versionNumber: number;

      if (reusable) {
        versionId = published.id;
        versionNumber = (
          await tx.query<{ version: number }>(`select version from assessment_versions where id = $1`, [
            published.id,
          ])
        ).rows[0].version;
      } else {
        // Retire the previous published version first: the database allows only
        // one published version per assessment.
        await tx.query(
          `update assessment_versions set status = 'retired'
            where assessment_id = $1 and status = 'published'`,
          [assessmentRow.id],
        );

        const next = (
          await tx.query<{ id: string; version: number }>(
            `insert into assessment_versions
               (assessment_id, version, status, instructions, duration_seconds, question_count,
                min_completion_ratio, randomize_question_order, allow_flagging, allow_resume, scoring_config)
             values ($1,
                     (select coalesce(max(version), 0) + 1 from assessment_versions where assessment_id = $1),
                     'draft', $2, $3, $4, 0.9, true, true, true, $5)
             returning id, version`,
            [
              assessmentRow.id,
              assessment.instructions,
              assessment.durationSeconds,
              questions.length,
              json({
                models: ['correct_answer', 'likert_5pt', 'dimension_normalisation', 'weighted_profile_match'],
                rule_version: 1,
                content_hash: contentHash,
                norms: null,
                note: 'No population norms exist for this instrument. Norm-based output is deliberately not produced.',
              }),
            ],
          )
        ).rows[0];
        versionId = next.id;
        versionNumber = next.version;

        for (const [index, dimension] of assessment.dimensions.entries()) {
          await tx.query(
            `insert into assessment_dimensions
               (assessment_version_id, key, label, kind, description, weight, display_order)
             values ($1, $2, $3, $4, $5, $6, $7)
             on conflict (assessment_version_id, key) do update
               set label = excluded.label, description = excluded.description,
                   kind = excluded.kind, weight = excluded.weight, display_order = excluded.display_order`,
            [
              versionId,
              dimension.key,
              dimension.label,
              dimension.kind,
              dimension.description,
              dimension.weight,
              index,
            ],
          );
        }

        for (const [index, question] of questions.entries()) {
          const qid = stableUuid(`q:${versionId}:${question.key}`);

          await tx.query(
            `insert into questions
               (id, assessment_version_id, external_key, dimension_key, type, prompt, help_text,
                reverse_scored, scale_labels, display_order, is_active)
             values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true)
             on conflict (assessment_version_id, external_key) do update
               set prompt = excluded.prompt, help_text = excluded.help_text,
                   reverse_scored = excluded.reverse_scored, display_order = excluded.display_order,
                   is_active = true`,
            [
              qid,
              versionId,
              question.key,
              question.dimension,
              question.type,
              question.prompt,
              question.helpText,
              question.reverseScored,
              question.type === 'likert' ? json([1, 2, 3, 4, 5]) : null,
              index,
            ],
          );

          for (const [optionIndex, option] of question.options.entries()) {
            await tx.query(
              `insert into question_options (id, question_id, label, value, is_correct, display_order)
               values ($1, $2, $3, $4, $5, $6)
               on conflict (question_id, label) do update
                 set value = excluded.value, is_correct = excluded.is_correct,
                     display_order = excluded.display_order`,
              [
                stableUuid(`o:${versionId}:${question.key}:${optionIndex}`),
                qid,
                option.label,
                question.type === 'likert' ? String(optionIndex + 1) : null,
                option.isCorrect ?? false,
                optionIndex,
              ],
            );
          }
        }

        await tx.query(
          `insert into scoring_rules (assessment_version_id, rule_version, definition)
           values ($1, 1, $2)
           on conflict (assessment_version_id, rule_version) do update set definition = excluded.definition`,
          [
            versionId,
            json({
              model: 'platform-v1',
              assessment: assessment.slug,
              aptitude: 'fraction-of-items-correct',
              self_report: 'likert-1-to-5-normalised',
              reverse_scored_items: questions.filter((question) => question.reverseScored).map((question) => question.key),
              profile_match: 'weighted-mean-of-normalised-dimension-scores',
              norms: null,
              content_hash: contentHash,
            }),
          ],
        );

        await tx.query(
          `update assessment_versions set status = 'published', published_at = now() where id = $1`,
          [versionId],
        );
      }

      /* ---------------- profiles ---------------- */

      for (const profile of assessment.profiles) {
        await tx.query(
          `insert into career_profiles
             (key, label, kind, summary, dimension_weights, subjects, activities, pathways, display_order, is_active)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, true)
           on conflict (key) do update
             set label = excluded.label, kind = excluded.kind, summary = excluded.summary,
                 dimension_weights = excluded.dimension_weights, subjects = excluded.subjects,
                 activities = excluded.activities, pathways = excluded.pathways,
                 display_order = excluded.display_order, is_active = true`,
          [
            profile.key,
            profile.label,
            profile.kind,
            profile.summary,
            json(profile.dimensionWeights),
            json(profile.subjects),
            json(profile.activities),
            json(profile.pathways),
            globalProfileOrder,
          ],
        );
        profileOrder.push({ key: profile.key, order: globalProfileOrder });
        globalProfileOrder += 1;
      }

      /* ---------------- interpretation templates ---------------- */

      for (const dimension of assessment.dimensions) {
        const guidance = dimension.guidance;
        const bands = [
          {
            band: 'high',
            content: {
              text: guidance.high,
              measures: guidance.measures,
              indicators: guidance.behaviouralIndicators,
              strengths: guidance.strengths,
              academic: guidance.academicImplications,
              career: guidance.careerImplications,
              activities: guidance.activities,
              questions: guidance.discussionQuestions,
            },
          },
          {
            band: 'moderate',
            content: {
              text: guidance.moderate,
              measures: guidance.measures,
              indicators: guidance.behaviouralIndicators,
              strengths: guidance.strengths,
              academic: guidance.academicImplications,
              career: guidance.careerImplications,
              activities: guidance.activities,
              questions: guidance.discussionQuestions,
            },
          },
          {
            band: 'low',
            content: {
              text: guidance.low,
              measures: guidance.measures,
              indicators: guidance.behaviouralIndicators,
              development: guidance.developmentAreas,
              academic: guidance.academicImplications,
              career: guidance.careerImplications,
              activities: guidance.activities,
              questions: guidance.discussionQuestions,
            },
          },
          {
            band: 'borderline',
            content: {
              text: `The answers on ${dimension.label.toLowerCase()} were close to the midpoint. Treat this as an area to test through experience rather than a settled result.`,
              measures: guidance.measures,
            },
          },
          {
            band: 'inconclusive',
            content: {
              text: `There were too few usable answers on ${dimension.label.toLowerCase()} to describe a clear position. Coverage matters: a blank item is not the same as a neutral answer.`,
              measures: guidance.measures,
            },
          },
        ];

        for (const entry of bands) {
          await tx.query(
            `insert into interpretation_templates
               (assessment_slug, dimension_key, band, template_version, content, status, reviewed_by, reviewed_at, updated_by)
             values ($1, $2, $3, 1, $4, 'published', $5, now(), $5)
             on conflict (assessment_slug, dimension_key, band, template_version) do update
               set content = excluded.content, status = 'published',
                   reviewed_by = excluded.reviewed_by, reviewed_at = now(), updated_by = excluded.updated_by`,
            [assessment.slug, dimension.key, entry.band, json(entry.content), counsellorUserId],
          );
        }
      }

      /* ---------------- product and report template ---------------- */

      await tx.query(
        `insert into products (assessment_id, name, description, price_in_paise)
         values ($1, $2, 'Single assessment, includes student, counsellor and parent PDF reports.', $3)
         on conflict (assessment_id) do update
           set name = excluded.name, description = excluded.description, price_in_paise = excluded.price_in_paise`,
        [assessmentRow.id, assessment.title, assessment.slug === 'stream-selector' ? 96000 : 49900],
      );

      await tx.query(
        `insert into report_templates (key, assessment_id, name, template_version, config)
         values ($1, $2, $3, 1, $4)
         on conflict (key, template_version) do update set config = excluded.config, name = excluded.name`,
        [
          assessment.slug,
          assessmentRow.id,
          `${assessment.shortTitle} Report`,
          json({
            pageSize: 'A4',
            pages: ['cover', ...assessment.reportSections, 'disclaimer'],
            includeRadar: assessment.dimensions.length >= 4,
            includeBarChart: true,
            audiences: ['student', 'counsellor', 'parent', 'integrated'],
          }),
        ],
      );

      /* ---------------- development assignment ---------------- */

      const token = demoAssignmentToken(assessment.slug);
      if (token) {
        // Revoke any live assignment for this assessment, across every version.
        // A content change publishes a new version, and the stable demo token
        // then conflicts with its old row; if an older version still had a live
        // assignment, reviving the token would create two live rows for that
        // student and trip the active-assignment index.
        await tx.query(
          `update assessment_assignments
              set revoked_at = now(), status = 'revoked'
            where organization_id = $1 and student_id = $2
              and status in ('assigned', 'in_progress')
              and assessment_version_id in (
                select av.id from assessment_versions av
                 join assessments a on a.id = av.assessment_id
                where a.slug = $3
              )`,
          [org.id, student.id, assessment.slug],
        );

        await tx.query(
          `insert into assessment_assignments
             (organization_id, student_id, assessment_version_id, token_hash, token_hint,
              max_attempts, expires_at, created_by)
           values ($1, $2, $3, $4, $5, 2, now() + interval '30 days', $6)
           on conflict (token_hash) do update
             set assessment_version_id = excluded.assessment_version_id,
                 status = 'assigned', revoked_at = null,
                 max_attempts = excluded.max_attempts,
                 expires_at = now() + interval '30 days'`,
          [org.id, student.id, versionId, hashToken(token), tokenHint(token), counsellorUserId],
        );

        demoAssignments.push({ slug: assessment.slug, title: assessment.title, token });
      }

      // Give the counsellor one assignment to demonstrate the roster for a
      // second student, without creating a login for that student.
      if (assessment.slug === 'multi-dimensional-psychometric') {
        const secondToken = demoAssignmentToken('multi-dimensional-psychometric-rohan');
        if (secondToken) {
          await tx.query(
            `update assessment_assignments
                set revoked_at = now(), status = 'revoked'
              where organization_id = $1 and student_id = $2
                and status in ('assigned', 'in_progress')
                and assessment_version_id in (
                  select av.id from assessment_versions av
                   join assessments a on a.id = av.assessment_id
                  where a.slug = $3
                )`,
            [org.id, secondStudent.id, assessment.slug],
          );
          await tx.query(
            `insert into assessment_assignments
               (organization_id, student_id, assessment_version_id, token_hash, token_hint,
                max_attempts, expires_at, created_by)
             values ($1, $2, $3, $4, $5, 1, now() + interval '30 days', $6)
             on conflict (token_hash) do update
               set assessment_version_id = excluded.assessment_version_id,
                   status = 'assigned', revoked_at = null,
                   max_attempts = excluded.max_attempts,
                   expires_at = now() + interval '30 days'`,
            [org.id, secondStudent.id, versionId, hashToken(secondToken), tokenHint(secondToken), counsellorUserId],
          );
        }
      }

      void versionNumber;
    }

    /* ---------------- credits ---------------- */

    const creditProducts = await tx.query<{ id: string }>(`select id from products`);
    for (const product of creditProducts.rows) {
      const existing = await tx.query<{ n: number }>(
        `select count(*)::int as n from credit_transactions where organization_id = $1 and product_id = $2`,
        [org.id, product.id],
      );
      if ((existing.rows[0]?.n ?? 0) === 0) {
        await tx.query(
          `insert into credit_transactions (organization_id, product_id, delta, reason)
           values ($1, $2, 25, 'seed: development credit grant')`,
          [org.id, product.id],
        );
      }
    }

    /* ---------------- audit ---------------- */

    await tx.query(
      `insert into audit_logs (actor_id, actor_role, action, entity_type, entity_id, metadata)
       values ($1, 'admin', 'seed.run', 'assessment_catalogue', $2, $3)`,
      [
        adminUserId,
        'platform',
        json({
          assessments: ASSESSMENTS_WITH_PROFILES.length,
          questions: TOTAL_QUESTION_COUNT,
          careers: CAREERS.length,
          profiles: profileOrder.length,
        }),
      ],
    );
  });

  reportSummary(pendingActivations, demoAssignments);
}

function reportSummary(
  pending: { name: string; email: string; url: string }[],
  assignments: SummaryAssignment[],
): void {
  const base = baseUrl();
  const bySlug = Object.fromEntries(assignments.map((assignment) => [assignment.slug, assignment]));

  process.stdout.write(`
  Seed complete.
    assessments        ${ASSESSMENTS_WITH_PROFILES.length}
    questions          ${TOTAL_QUESTION_COUNT}
    occupations        ${CAREERS.length}
    interpretation     every dimension, five bands, version 1
    reports            student, counsellor and parent artefacts per attempt

  Accounts
    administrator      admin@psychometric.local       password: ${DEV_ADMIN_PASSWORD}
      sign in          ${base}/admin/signin
    counsellor         counsellor@psychometric.local  password: ${DEV_COUNSELLOR_PASSWORD}
      sign in          ${base}/signin
    teacher            meera.iyer@greenfield.example  password: ${DEV_TEACHER_PASSWORD}
      sign in          ${base}/teacher/signin
    student            student@psychometric.local     password: ${DEV_STUDENT_PASSWORD}
      sign in          ${base}/signin
    parent             parent@psychometric.local      password: ${DEV_PARENT_PASSWORD}
      sign in          ${base}/signin

  Pending teacher activation (single use, 48 hours)
${pending.map((p) => `    ${p.name} <${p.email}>\n      ${p.url}`).join('\n')}

  Development assessment links (valid 30 days)
${ASSESSMENTS_WITH_PROFILES.map((assessment) => {
  const entry = bySlug[assessment.slug];
  return entry
    ? `    ${assessment.shortTitle.padEnd(20)} ${base}/assessment/${entry.token}`
    : `    ${assessment.shortTitle.padEnd(20)} no development token (set SEED_ASSIGNMENT_TOKEN_${assessment.slug
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '_')} in production)`;
}).join('\n')}

  Tip: open the counsellor dashboard at ${base}/counsellor after signing in.
`);
}

const isDirectRun = process.argv[1]?.includes('seed');
if (isDirectRun) {
  seed()
    .then(() => process.exit(0))
    .catch((err) => {
      process.stderr.write(`seed failed: ${(err as Error).stack}\n`);
      process.exit(1);
    });
}
