# Psychometric Assessment Platform

A complete, deterministic career-guidance platform for students in Grades 8–12.
It runs **nine assessments, exactly 809 questions**, from assignment link to
scored profile and multi-audience PDF reports, with counsellor, parent and
administrator workflows around them.

There is **no AI, ML, LLM, generative API, or runtime question generation**
anywhere in the product. Questions, interpretation copy, career profiles and
report templates are authored and version-controlled. Scoring and matching are
fixed mathematical rules, so the same answers always produce the same result.

Everything in this repository runs locally with no database server and no
external credentials.

---

## What works

| Capability | Status |
| --- | --- |
| Nine assessments, 809 authored questions | Done, catalogue integrity asserted |
| Deterministic scoring: answer-key, Likert, reverse items, weighted matching | Done, unit tested |
| Server-authoritative timer, autosave, resume, duplicate-submit guard | Done, integration tested |
| Enforced 90% completion floor | Done, tested |
| Student, parent, counsellor and administrator roles with RBAC | Done |
| Student + counsellor + parent PDF for every assessment | Done |
| Optional integrated counsellor report | Done |
| Counsellor observations, versioning, approval and withdrawal | Done, tested |
| Institution branding, multi-institution isolation, audit logs | Done |
| Consent, retention and deletion records | Done |
| Role dashboards for student, parent, counsellor and admin | Done |
| Historical report reproducibility tied to assessment/scoring versions | Done |
| Postgres schema, migrations, RLS, immutable-result triggers | Done, verified against real Postgres |
| Integration and regression tests | 138 passing |

The UI is a premium navy / teal / muted-purple / white / soft-grey system:
student screens are calm and friendly, counsellor screens are information-dense,
and the admin console is compact and efficient.

---

## Quick start

```bash
npm install
cp .env.example .env.local     # optional; defaults work
npm run db:migrate             # creates ./pglite and applies migrations
npm run db:seed                # seeds catalogue, demo school and accounts
npm run dev
```

### Demo accounts

The seed creates one working account per role. All passwords are development
only and must be replaced before any real deployment.

| Role | Email | Password | Sign-in |
| --- | --- | --- | --- |
| Administrator | `admin@psychometric.local` | `Beacon#Admin2026` | `/admin/signin` |
| Counsellor | `counsellor@psychometric.local` | `Counsel#2026` | `/signin` |
| Teacher | `meera.iyer@greenfield.example` | `Greenfield#2026` | `/teacher/signin` |
| Student | `student@psychometric.local` | `Student#2026` | `/signin` |
| Parent | `parent@psychometric.local` | `Parent#2026` | `/signin` |

The seed also prints one development assessment link per assessment. The Stream
Selector link is controlled by `SEED_ASSIGNMENT_TOKEN`; the others use stable
`dev-<slug>-assignment-token-2026` values in development.

### Main routes

| Route | Purpose |
| --- | --- |
| `/` | Public overview and sign-in entry points |
| `/assessment/[token]` | Assignment landing page (title, count, duration) |
| `/assessment/[token]/take` | Timed runner with autosave, flags and resume |
| `/results/[sessionId]` | Role-filtered results and report downloads |
| `/student` | Student dashboard |
| `/parent` | Parent dashboard for linked children |
| `/counsellor` | Caseload, attempt workspace, notes and approvals |
| `/teacher` | Teacher home |
| `/admin` | Branding, retention, catalogue and account overview |
| `/admin/teachers` | Teacher creation, activation, reset and disable |
| `/api/report-documents/[documentId]` | Authorised audience-specific PDF download |
| `/api/reports/[reportId]` | Legacy authenticated report download |

---

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run test` | Vitest unit + integration suite |
| `npm run db:migrate` | Apply migrations (`-- --reset` to rebuild) |
| `npm run db:seed` | Seed catalogue, demo school, accounts and assignments |
| `npm run db:probe` | Verify schema security guarantees |
| `npm run demo:report` | End-to-end attempt + 27 PDFs under `.reports/demo/` |
| `npm run inspect:pdf <file>` | Page/blank-page check on a rendered report |

---

## The nine assessments

| Assessment | Slug | Questions | Dimensions | Match profiles |
| --- | --- | ---: | ---: | ---: |
| Stream Selector Test | `stream-selector` | 135 | 11 | 7 |
| Commerce Branch Selector | `commerce-branch-selector` | 70 | 12 | 12 |
| Engineering Branch Selector | `engineering-branch-selector` | 70 | 13 | 13 |
| Multi-Dimensional Psychometric Test | `multi-dimensional-psychometric` | 120 | 8 | 5 |
| Learning Style Assessment | `learning-style` | 70 | 7 | – |
| Humanities Branch Selector | `humanities-branch-selector` | 70 | 14 | 14 |
| Multiple Intelligence Assessment | `multiple-intelligence` | 70 | 8 | – |
| Ideal Career Assessment | `ideal-career` | 140 | 16 | 128 occupations |
| Personality Type Explorer | `personality-type` | 64 | 4 | – |
| **Total** | | **809** | | |

The catalogue lives in `src/server/content/platform/`. `assertAssessmentCatalogue()`
fails the seed and the test suite if a slug, count, dimension, profile weight or
item prompt drifts.

### Content policy

- Questions are authored in TypeScript and seeded into versioned database rows.
- `question-factory.ts` only composes the fixed bank: it pairs authored stems and
  topics deterministically and rejects duplicate prompts.
- Reverse-worded items are explicitly authored; the integrity check confirms that
  a reverse item is actually worded against its dimension.
- Personality and Multiple Intelligence results are labelled **exploratory /
  MBTI-inspired / Gardner-inspired**, never official, clinical or diagnostic.

---

## Measurement integrity

**No population norms, percentiles or clinical cut-offs are produced.** There is
no norm group behind these instruments, so the platform reports:

- a raw score out of the item pool,
- a 0–100 normalisation within the student's own paper,
- a rank among the student's own dimensions,
- per-dimension coverage (answered / total),
- profile fit as a transparent weighted mean of the student's own scores.

**Aptitude and interest are never merged.** They answer different questions, and
the report discusses the tension rather than hiding it in one number.

**Unanswered items score zero.** Treating them as "not counted" would let a
student raise a score by answering only easy items. Coverage is shown beside
every dimension.

**Historical reports are reproducible.** Published versions are immutable except
for the `published → retired` lifecycle transition (migration `0011`). When
authored content changes, the seed retires the old version and publishes a new
one; existing attempts still point at the exact version and scoring rule they
used.

**Interpretation is rule-based.** `src/lib/scoring/platform-interpret.ts` composes
narrative from stored scores, authored guidance and profile metadata. It never
invents a number, never compares the student with a population, and never writes
a clinical claim. The same input always produces the same output.

---

## Reports

Every submitted attempt creates one `report_documents` row per audience:

- **Student** — friendly explanation, scores, profile fit, next steps.
- **Counsellor** — information-rich version including observations and sign-off.
- **Parent** — plain-language summary focused on how to support the student.
- **Integrated** — optional counsellor report combining the profile with the
  latest human-authored notes and approval.

`src/server/reports/platform-report.tsx` builds the PDF with
`@react-pdf/renderer`. It is rendered server-side, stored as bytes, and served
only through an authorised route. Downloads are audience-scoped: a student can
read only their own student copy, a parent only a linked child's parent copy,
staff only their own institution, and administrators everything.

```bash
npm run demo:report
```

This seeds a fresh database, completes one attempt for each of the nine
assessments, renders all three audience PDFs for each (27 files), and writes them
under `.reports/demo/`.

### Counsellor workflow

1. Open an attempt from `/counsellor`.
2. Write observations, discussion notes, parent feedback, strengths,
   exploration areas, recommendations, follow-up plan and a conclusion.
3. Every save creates a new immutable notes version.
4. Approve the report against a specific notes version and add a designation and
   signature text.
5. Withdraw approval if the report needs revision.
6. Optionally create the integrated counsellor report.

No observation is ever generated automatically. A report cannot be approved
against a notes version the counsellor did not author.

---

## Architecture

```
src/
  lib/
    domain/                 Shared vocabulary and report/result types
    scoring/engine.ts       Pure scoring. No DB, clock or I/O
    scoring/platform-interpret.ts  Deterministic narrative and profile matching
  server/
    content/platform/       Nine authored assessment definitions and 128 careers
    db/client.ts            PGlite (dev) | node-postgres (prod), one interface
    db/migrate.ts           Migration runner
    db/seed.ts              Idempotent seed with content-hash versioning
    auth/                   HMAC sessions, scrypt passwords, invite tokens
    dal/actor.ts            Actor resolution and authorization helpers
    dal/attempts.ts         Link resolution, attempts, autosave, scoring
    dal/reports.ts          Notes, approvals, report documents, integrated report
    dal/dashboard.ts        Role dashboards and counsellor caseload
    reports/                Generic multi-audience PDF and render pipeline
  app/
    actions/                Server Actions for attempts, counselling and admin
    assessment/[token]/     Landing page and timed runner
    results/[sessionId]/    Role-filtered results
    student|parent|counsellor|teacher|admin
    api/report-documents/   Authorised audience-specific download
db/migrations/              Numbered SQL migrations
db/dev/auth-shim.sql        LOCAL ONLY stand-in for Supabase auth.users
tests/                      Unit, integration and regression tests
```

The stack is Next.js 16 + React 19 + TypeScript + Tailwind CSS + Recharts, with
PostgreSQL (PGlite locally) behind a small raw-SQL data-access layer, Zod for
boundary validation and `@react-pdf/renderer` for PDFs. It deliberately does not
use Prisma or Puppeteer; the existing SQL and renderer are the supported path.

### Why a data access layer

Every read of student data goes through `src/server/dal`, and every function
requires an `Actor`. There is no query path that reaches a student's result
without one. Authorisation is a property of the function signature rather than
something each call site must remember.

Server Actions are a separate entry point from the page that rendered them, so
each one re-resolves and re-authorises the actor rather than trusting the page.

---

## Security and child data

- **Row-level security** scopes teachers and counsellors to their institution,
  students to their own records and parents to linked children.
- **Immutable results**: once submitted, answers, start time, dimension scores
  and matches cannot be rewritten. Audit logs are append-only.
- **Assignment links** are bearer credentials: only the SHA-256 hash is stored,
  links expire, are revocable, single-use at the attempt limit, and limited by
  `max_attempts`.
- **One live assignment per student per version**, enforced by a partial unique
  index.
- **Answer validation** rejects an option id that does not belong to the question
  and an out-of-range Likert value.
- **Passwords** use scrypt with per-account salts. Sign-in failures are uniform,
  accounts lock after repeated failures, and disabling an account bumps the
  credential version so live sessions stop immediately.
- **Consent, retention and deletion** records are stored per student, including
  parent consent for assessment, parent report and data processing.

The platform is aimed at minors in India. It does not sell or share student data
or run leaderboards. This is not legal advice: the DPDP Act 2023 and applicable
rules impose obligations that code alone cannot satisfy. Obtain a review before
taking real student data.

---

## Deployment notes

1. Apply `db/migrations` in order to a PostgreSQL/Supabase database.
2. Set `DATABASE_URL` and `DATABASE_PGSSL=true` for a managed database.
3. Set `AUTH_SECRET` to 32+ random bytes.
4. Choose durable report storage or object storage; serverless filesystems are
   ephemeral.
5. Set `SEED_ASSIGNMENT_TOKEN` (and optionally per-slug tokens) before seeding a
   shared environment; never ship the demo passwords.
6. Keep `@electric-sql/pglite`, `pg` and the react-pdf packages external in
   `serverExternalPackages`.

---

## Testing

```bash
npm run test
```

138 tests run against a real Postgres (PGlite) instance:

- `tests/platform.test.ts` — nine-assessment catalogue, exact 809 count,
  deterministic interpretation, profile matching, personality-code boundaries,
  report-document audience authorisation, and the counsellor notes/approval
  workflow.
- `tests/attempts.integration.test.ts` — link resolution, attempt idempotency,
  autosave, forged-value rejection, stable question order, duplicate-submit
  collapse, attempt limits, score persistence, report-document creation and
  cross-tenant denial.
- `tests/scoring.test.ts` — item credit, reverse scoring, F1 multi-select,
  normalisation, ranking, coverage and weighted matching.
- `tests/regressions.test.ts` — one test per defect found in the audit, including
  completion floor, reverse-item wording, multi-select canonicalisation,
  concurrent starts and the rate limiter.
- `tests/teachers.test.ts` — password policy, invites, lockout, admin-only
  management, credential-version session revocation and role separation.

---

## Known limitations

- The instruments are **exploratory educational tools**, not validated
  psychometric tests. They must not be used alone for admission, eligibility,
  streaming or a scholarship decision.
- Personality and Multiple Intelligence reports are clearly labelled as
  exploratory and inspired by familiar frameworks, not official instruments.
- There are no population norms or percentiles, by design.
- Content should be reviewed by a qualified assessor before real use with
  students.
- Email delivery for activation links is not wired; the seed and admin screen
  display the link for manual copying.
