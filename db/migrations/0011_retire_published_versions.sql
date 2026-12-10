-- 0011_retire_published_versions.sql
--
-- Retiring a published version is a lifecycle change, not a content edit. The
-- original guard blocked *every* update to a published row, which also blocked
-- the seed's "publish a new version when the authored bank changes" path and
-- left no way to replace content without deleting the database.
--
-- The guard still protects reproducibility: only the status may change, and
-- only from 'published' to 'retired'. Instructions, question count, duration,
-- completion floor and scoring config remain frozen forever.

create or replace function app.guard_published_version()
returns trigger
language plpgsql
as $$
begin
  if old.status = 'published' then
    if new.status = 'retired'
       and new.id = old.id
       and new.assessment_id = old.assessment_id
       and new.version = old.version
       and new.instructions is not distinct from old.instructions
       and new.duration_seconds = old.duration_seconds
       and new.question_count = old.question_count
       and new.min_completion_ratio = old.min_completion_ratio
       and new.randomize_question_order = old.randomize_question_order
       and new.allow_flagging = old.allow_flagging
       and new.allow_resume = old.allow_resume
       and new.scoring_config is not distinct from old.scoring_config
       and new.published_at is not distinct from old.published_at
    then
      -- A historical attempt still points at this row, and its questions are
      -- untouched, so the report stays reproducible.
      return new;
    end if;

    raise exception 'published version % is immutable; create a new version instead', old.version
      using errcode = 'restrict_violation';
  end if;

  return new;
end;
$$;
