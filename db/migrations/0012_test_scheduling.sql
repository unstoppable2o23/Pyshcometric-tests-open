-- 0012_test_scheduling.sql
-- Add test window (start_date/end_date) to assessment_versions
-- so Super Admins can control when assessments are available for attempt.

alter table assessment_versions add column if not exists start_date timestamptz;
alter table assessment_versions add column if not exists end_date timestamptz;

-- Comment: A version with start_date set means the assessment is not available
-- before that date. A version with end_date set means the assessment is no longer
-- available after that date. Either or both may be null (no window = always available).
comment on column assessment_versions.start_date is
  'Assessment start date — not available for attempt before this datetime.';
comment on column assessment_versions.end_date is
  'Assessment end date — not available for attempt after this datetime.';

-- Indexes to support date-gated queries
create index if not exists assessment_versions_start_idx
  on assessment_versions (start_date) where start_date is not null;
create index if not exists assessment_versions_end_idx
  on assessment_versions (end_date) where end_date is not null;
create index if not exists assessment_versions_window_idx
  on assessment_versions (start_date, end_date) where start_date is not null or end_date is not null;

-- Policy: RLS — students can only see/attempt versions within their window.
create policy assessment_versions_read on assessment_versions
  for select using (
    -- Always visible if no window is set (open-ended)
    start_date is null and end_date is null
    or -- Within window: current time falls between start and end
    (start_date is not null and end_date is not null and now() >= start_date and now() <= end_date)
    or -- Start-only window: current time >= start (no end = always open after start)
    (start_date is not null and end_date is null and now() >= start_date)
  );