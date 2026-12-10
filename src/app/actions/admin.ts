'use server';

/**
 * Administrator configuration actions: institutional branding and retention.
 * Both are organisation-scoped and audited.
 */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { resolveActor, AuthorizationError } from '@/server/dal/actor';
import { getDb } from '@/server/db/client';

export interface ActionResult<T> {
  ok: boolean;
  error?: string;
  data?: T;
}

async function admin() {
  const resolved = await resolveActor();
  if (!resolved.ok) throw new AuthorizationError('unauthenticated');
  if (resolved.actor.role !== 'admin') throw new AuthorizationError('forbidden');
  return resolved.actor;
}

function describe(err: unknown): string {
  if (err instanceof z.ZodError) return err.issues[0]?.message ?? 'Check the highlighted fields.';
  if (err instanceof AuthorizationError) return 'You do not have permission to do that.';
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}

const brandingSchema = z.object({
  organizationId: z.string().uuid(),
  institutionName: z.string().trim().max(200).nullable().optional(),
  address: z.string().trim().max(500).nullable().optional(),
  contactEmail: z.string().trim().email().max(200).nullable().optional().or(z.literal('')),
  contactPhone: z.string().trim().max(60).nullable().optional(),
  website: z.string().trim().max(200).nullable().optional(),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Primary colour must be a hex value like #172554.'),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Accent colour must be a hex value like #0F766E.'),
  reportCoverTitle: z.string().trim().max(200).nullable().optional(),
  footerText: z.string().trim().max(500).nullable().optional(),
  confidentialityText: z.string().trim().max(500).nullable().optional(),
  counsellorDesignation: z.string().trim().max(120).nullable().optional(),
  authorisedSignatory: z.string().trim().max(200).nullable().optional(),
  templateVersion: z.coerce.number().int().min(1).max(1000),
});

function nullIfEmpty(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export async function saveBrandingAction(
  input: z.input<typeof brandingSchema>,
): Promise<ActionResult<null>> {
  try {
    const actor = await admin();
    const parsed = brandingSchema.parse(input);
    const db = await getDb();

    await db.query(
      `insert into institution_branding
         (organization_id, institution_name, address, contact_email, contact_phone, website,
          primary_color, accent_color, report_cover_title, footer_text, confidentiality_text,
          counsellor_designation, authorised_signatory, template_version, updated_by)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
       on conflict (organization_id) do update
         set institution_name = excluded.institution_name,
             address = excluded.address,
             contact_email = excluded.contact_email,
             contact_phone = excluded.contact_phone,
             website = excluded.website,
             primary_color = excluded.primary_color,
             accent_color = excluded.accent_color,
             report_cover_title = excluded.report_cover_title,
             footer_text = excluded.footer_text,
             confidentiality_text = excluded.confidentiality_text,
             counsellor_designation = excluded.counsellor_designation,
             authorised_signatory = excluded.authorised_signatory,
             template_version = excluded.template_version,
             updated_by = excluded.updated_by,
             updated_at = now()`,
      [
        parsed.organizationId,
        nullIfEmpty(parsed.institutionName),
        nullIfEmpty(parsed.address),
        nullIfEmpty(parsed.contactEmail),
        nullIfEmpty(parsed.contactPhone),
        nullIfEmpty(parsed.website),
        parsed.primaryColor,
        parsed.accentColor,
        nullIfEmpty(parsed.reportCoverTitle),
        nullIfEmpty(parsed.footerText),
        nullIfEmpty(parsed.confidentialityText),
        nullIfEmpty(parsed.counsellorDesignation),
        nullIfEmpty(parsed.authorisedSignatory),
        parsed.templateVersion,
        actor.userId,
      ],
    );

    await db.query(
      `insert into audit_logs (actor_id, actor_role, action, entity_type, entity_id, metadata)
       values ($1, 'admin', 'branding.updated', 'organization', $2, $3)`,
      [actor.userId, parsed.organizationId, JSON.stringify({ templateVersion: parsed.templateVersion })],
    );

    revalidatePath('/admin');
    revalidatePath('/counsellor');
    return { ok: true, data: null };
  } catch (err) {
    return { ok: false, error: describe(err) };
  }
}

const retentionSchema = z.object({
  organizationId: z.string().uuid(),
  assessmentRetentionMonths: z.coerce.number().int().min(1).max(1200),
  reportRetentionMonths: z.coerce.number().int().min(1).max(1200),
});

export async function saveRetentionAction(
  input: z.input<typeof retentionSchema>,
): Promise<ActionResult<null>> {
  try {
    const actor = await admin();
    const parsed = retentionSchema.parse(input);
    const db = await getDb();

    await db.query(
      `insert into data_retention_settings
         (organization_id, assessment_retention_months, report_retention_months, updated_by)
       values ($1,$2,$3,$4)
       on conflict (organization_id) do update
         set assessment_retention_months = excluded.assessment_retention_months,
             report_retention_months = excluded.report_retention_months,
             updated_by = excluded.updated_by,
             updated_at = now()`,
      [
        parsed.organizationId,
        parsed.assessmentRetentionMonths,
        parsed.reportRetentionMonths,
        actor.userId,
      ],
    );

    await db.query(
      `insert into audit_logs (actor_id, actor_role, action, entity_type, entity_id, metadata)
       values ($1, 'admin', 'retention.updated', 'organization', $2, $3)`,
      [
        actor.userId,
        parsed.organizationId,
        JSON.stringify({
          assessmentRetentionMonths: parsed.assessmentRetentionMonths,
          reportRetentionMonths: parsed.reportRetentionMonths,
        }),
      ],
    );

    revalidatePath('/admin');
    return { ok: true, data: null };
  } catch (err) {
    return { ok: false, error: describe(err) };
  }
}
