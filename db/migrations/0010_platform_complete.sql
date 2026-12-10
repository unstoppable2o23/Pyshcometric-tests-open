-- 0010_platform_complete.sql
-- Full nine-assessment platform: counselling workflow, branding, careers,
-- parent access, editable interpretation content, and versioned report artefacts.
--
-- The original vertical slice modelled one child report per attempt. The full
-- platform needs nine student reports, nine counsellor reports, nine parent
-- summaries and one optional integrated report, so report artefacts move to
-- `report_documents` and keep their own immutable byte copy.

-- ---------------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------------
-- Existing installations may already have a teacher role. It is retained for
-- backwards compatibility, while the four product roles are student, parent,
-- counsellor and administrator. A teacher can be granted the counsellor
-- capability by changing their profile role.
alter type app.user_role add value if not exists 'counsellor';
alter type app.user_role add value if not exists 'parent';

-- ---------------------------------------------------------------------------
-- People and institutional configuration
-- ---------------------------------------------------------------------------
alter table profiles add column if not exists designation text;
alter table profiles add column if not exists registration_number text;

create table if not exists parent_students (
  id              uuid primary key default gen_random_uuid(),
  parent_user_id  uuid not null references profiles (id) on delete cascade,
  student_id      uuid not null references students (id) on delete cascade,
  relationship    text not null default 'guardian',
  consent_given   boolean not null default false,
  consent_at      timestamptz,
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  unique (parent_user_id, student_id)
);

create index if not exists parent_students_parent_idx on parent_students (parent_user_id) where is_active;
create index if not exists parent_students_student_idx on parent_students (student_id) where is_active;

create table if not exists institution_branding (
  organization_id      uuid primary key references organizations (id) on delete cascade,
  institution_name     text,
  address              text,
  contact_email        text,
  contact_phone        text,
  website              text,
  primary_color        text not null default '#172554',
  accent_color         text not null default '#0F766E',
  logo_data_url        text,
  report_cover_title   text,
  footer_text          text,
  confidentiality_text text,
  counsellor_designation text,
  authorised_signatory text,
  signature_data_url   text,
  template_version     int not null default 1,
  updated_by           uuid references profiles (id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create trigger institution_branding_touch
  before update on institution_branding
  for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Careers and courses
-- ---------------------------------------------------------------------------
create table if not exists courses (
  id              uuid primary key default gen_random_uuid(),
  key             text not null unique,
  name            text not null,
  level           text not null default 'undergraduate'
                  check (level in ('school','undergraduate','postgraduate','diploma','certification')),
  stream          text,
  duration        text,
  entrance_exams  jsonb not null default '[]'::jsonb,
  description     text not null default '',
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table if not exists careers (
  id              uuid primary key default gen_random_uuid(),
  key             text not null unique,
  title           text not null,
  riasec_code     text not null check (riasec_code ~ '^[RIASEC]{3}$'),
  cluster         text not null default '',
  summary         text not null default '',
  courses         jsonb not null default '[]'::jsonb,
  skills          jsonb not null default '[]'::jsonb,
  pathways        jsonb not null default '[]'::jsonb,
  work_environment text not null default '',
  is_active       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index if not exists careers_riasec_idx on careers (riasec_code) where is_active;

create trigger courses_touch before update on courses for each row execute function app.touch_updated_at();
create trigger careers_touch before update on careers for each row execute function app.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Editable, versioned interpretation library
-- ---------------------------------------------------------------------------
create table if not exists interpretation_templates (
  id                uuid primary key default gen_random_uuid(),
  assessment_slug   text not null,
  dimension_key     text not null,
  band              text not null check (band in ('high','moderate','low','borderline','inconclusive')),
  template_version  int not null default 1,
  content           jsonb not null,
  status            text not null default 'published' check (status in ('draft','published','retired')),
  reviewed_by       uuid references profiles (id) on delete set null,
  reviewed_at       timestamptz,
  updated_by        uuid references profiles (id) on delete set null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (assessment_slug, dimension_key, band, template_version)
);

create unique index if not exists interpretation_templates_published
  on interpretation_templates (assessment_slug, dimension_key, band)
  where status = 'published';

create trigger interpretation_templates_touch
  before update on interpretation_templates
  for each row execute function app.touch_updated_at();

-- A lightweight review ledger for question and interpretation content.
create table if not exists content_reviews (
  id              uuid primary key default gen_random_uuid(),
  entity_type     text not null check (entity_type in ('question','interpretation','career','course','template')),
  entity_id       text not null,
  assessment_slug text,
  version         int not null default 1,
  status          text not null default 'pending' check (status in ('pending','approved','changes_requested')),
  reviewer_id     uuid references profiles (id) on delete set null,
  notes           text,
  created_at      timestamptz not null default now(),
  reviewed_at     timestamptz
);

-- ---------------------------------------------------------------------------
-- Report artefacts
-- ---------------------------------------------------------------------------
create table if not exists report_documents (
  id                uuid primary key default gen_random_uuid(),
  organization_id   uuid not null references organizations (id) on delete cascade,
  student_id        uuid not null references students (id) on delete cascade,
  session_id        uuid references assessment_sessions (id) on delete cascade,
  assessment_slug   text not null,
  kind              text not null check (kind in ('student','counsellor','parent','integrated')),
  reference         text not null unique,
  template_version  int not null default 1,
  status            app.report_status not null default 'pending',
  content           bytea,
  byte_size         bigint check (byte_size is null or byte_size > 0),
  generated_by      uuid references profiles (id) on delete set null,
  counsellor_id     uuid references profiles (id) on delete set null,
  metadata          jsonb not null default '{}'::jsonb,
  error             text,
  generated_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists report_documents_session_idx
  on report_documents (session_id, kind, created_at desc);
create index if not exists report_documents_student_idx
  on report_documents (student_id, kind, created_at desc);
create index if not exists report_documents_org_idx
  on report_documents (organization_id, created_at desc);

create trigger report_documents_touch
  before update on report_documents
  for each row execute function app.touch_updated_at();

-- Counsellor observations are human-authored, editable, and versioned. They are
-- never generated by the scoring engine.
create table if not exists counsellor_notes (
  id                 uuid primary key default gen_random_uuid(),
  session_id         uuid not null references assessment_sessions (id) on delete cascade,
  counsellor_id      uuid not null references profiles (id) on delete cascade,
  version            int not null default 1,
  initial_observations text not null default '',
  student_discussion text not null default '',
  parent_feedback    text not null default '',
  academic_background text not null default '',
  additional_strengths text not null default '',
  exploration_areas  text not null default '',
  recommendations    text not null default '',
  follow_up_plan     text not null default '',
  conclusion         text not null default '',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (session_id, counsellor_id, version)
);

create trigger counsellor_notes_touch
  before update on counsellor_notes
  for each row execute function app.touch_updated_at();

create table if not exists counsellor_approvals (
  id                 uuid primary key default gen_random_uuid(),
  session_id         uuid not null references assessment_sessions (id) on delete cascade,
  counsellor_id      uuid not null references profiles (id) on delete cascade,
  notes_version      int not null,
  report_document_id uuid references report_documents (id) on delete set null,
  status             text not null default 'approved'
                     check (status in ('draft','approved','withdrawn')),
  counsellor_name    text not null,
  designation        text,
  approved_at        timestamptz,
  signature_text     text,
  created_at         timestamptz not null default now(),
  unique (session_id, counsellor_id, notes_version)
);

create table if not exists consent_records (
  id              uuid primary key default gen_random_uuid(),
  student_id      uuid not null references students (id) on delete cascade,
  parent_user_id  uuid references profiles (id) on delete set null,
  consent_type    text not null check (consent_type in ('assessment','parent_report','data_processing','retention')),
  granted         boolean not null,
  granted_at      timestamptz not null default now(),
  withdrawn_at    timestamptz,
  evidence        text,
  created_by      uuid references profiles (id) on delete set null
);

create index if not exists consent_student_idx on consent_records (student_id, consent_type, granted_at desc);

-- Retention metadata kept separately from the person record so a policy change
-- does not require rewriting the student row.
create table if not exists data_retention_settings (
  organization_id       uuid primary key references organizations (id) on delete cascade,
  assessment_retention_months int not null default 84 check (assessment_retention_months between 1 and 1200),
  report_retention_months     int not null default 84 check (report_retention_months between 1 and 1200),
  updated_by            uuid references profiles (id) on delete set null,
  updated_at            timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- RLS for the new tables. Reads follow organisation/student access; writes are
-- performed by the service connection after DAL checks.
-- ---------------------------------------------------------------------------
alter table parent_students          enable row level security;
alter table institution_branding     enable row level security;
alter table courses                  enable row level security;
alter table careers                  enable row level security;
alter table interpretation_templates enable row level security;
alter table content_reviews          enable row level security;
alter table report_documents         enable row level security;
alter table counsellor_notes         enable row level security;
alter table counsellor_approvals     enable row level security;
alter table consent_records          enable row level security;
alter table data_retention_settings  enable row level security;

create policy parent_students_read on parent_students
  for select using (
    app.is_admin()
    or parent_user_id = app.current_user_id()
    or student_id = any (app.actor_student_ids())
  );

create policy branding_read on institution_branding
  for select using (app.is_admin() or organization_id = app.current_org_id());

create policy branding_admin_write on institution_branding
  for all using (app.is_admin() or organization_id = app.current_org_id())
  with check (app.is_admin() or organization_id = app.current_org_id());

create policy courses_read on courses for select using (true);
create policy careers_read on careers for select using (is_active or app.is_admin());
create policy interpretations_read on interpretation_templates for select using (true);

create policy content_reviews_read on content_reviews
  for select using (app.is_admin() or app.current_role()::text = 'counsellor');
create policy content_reviews_write on content_reviews
  for all using (app.is_admin()) with check (app.is_admin());

create policy report_documents_read on report_documents
  for select using (app.can_access_session(session_id) or app.can_access_student(student_id));

create policy counsellor_notes_read on counsellor_notes
  for select using (app.can_access_session(session_id) or app.current_role()::text = 'counsellor');

create policy counsellor_approvals_read on counsellor_approvals
  for select using (app.can_access_session(session_id) or app.current_role()::text = 'counsellor');

create policy consent_read on consent_records
  for select using (app.can_access_student(student_id) or app.is_admin());

create policy retention_read on data_retention_settings
  for select using (app.is_admin() or organization_id = app.current_org_id());
