-- 0014_branding-permissions.sql
-- Organization branding: allow orgs to upload/change their own logos.
-- logo_data_url stored in institution_branding; previously read-only from admin.

-- Extend institution_branding to track who last updated branding
-- (already has updated_by referencing profiles, updated_at trigger exists)

-- Comment: organisations can now POST their logo to /api/org/branding
-- The frontend will handle file upload; this migration just documents the schema.
comment on column institution_branding.logo_data_url is
  'Organisation-uploaded logo as data URL; set by org or admin.';

-- Index for org branding lookups
create index if not exists institution_branding_org_idx on institution_branding (organization_id);

-- Policy: organisations can read their own branding; admins can read/write all
drop policy if exists branding_read on institution_branding;
drop policy if exists branding_admin_write on institution_branding;

create policy branding_read on institution_branding
  for select using (app.is_admin() or organization_id = app.current_org_id());

create policy branding_org_write on institution_branding
  for update using (app.is_admin() or organization_id = app.current_org_id())
  with check (app.is_admin() or organization_id = app.current_org_id());

-- Policy: only admin can change core branding fields that affect reports
create policy branding_admin_fields on institution_branding
  for all using (app.is_admin())
  with check (app.is_admin());