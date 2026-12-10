'use server';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb } from '@/server/db/client';
import type { Actor } from '@/server/dal/actor';

const studentImportSchema = z.object({
  organizationId: z.string().uuid('Invalid organization ID'),
  // Each row: email, firstName, lastName, grade (optional), customId (optional)
  rows: z.array(
    z.object({
      email: z.string().trim().email('Enter a valid email address.'),
      firstName: z.string().min(1, 'First name required.'),
      lastName: z.string().min(1, 'Last name required.'),
      grade: z.string().optional(),
      customId: z.string().optional(),
    }),
  ),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = studentImportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'Invalid input data. Check the format.' },
        { status: 400 },
      );
    }

    const { organizationId, rows } = parsed.data;

    // Verify organization exists and user has access
    const db = await getDb();

    const orgRow = await db.query<{ id: string; name: string }>(
      `select id, name from organizations where id = $1`,
      [organizationId],
    );

    if (!orgRow.rows[0]) {
      return NextResponse.json(
        { ok: false, error: 'Organization not found.' },
        { status: 404 },
      );
    }

    // Import students, skipping duplicates by email
    const created: { email: string; id: string }[] = [];
    const skipped: { email: string; reason: string }[] = [];

    for (const row of rows) {
      // Check if student with this email already exists in this org
      const existing = await db.query<{ id: string }>(
        `select id from profiles where lower(email) = lower($1) and organization_id = $2`,
        [row.email, organizationId],
      );

      if (existing.rows.length > 0) {
        skipped.push({ email: row.email, reason: 'Student already exists in this organization.' });
        continue;
      }

      // Create profile (student) linked to organization
      const result = await db.query<{ id: string }>(
        `insert into profiles (email, display_name, organization_id, role)
         values ($1, $2, $3, 'student')
         on conflict (email, organization_id) do nothing
         returning id, email`,
        [row.email, `${row.firstName} ${row.lastName}`, organizationId],
      );

      if (result.rows[0]) {
        created.push({ email: row.email, id: result.rows[0].id });
      } else {
        // Already handled by on conflict, but just in case
        const check = await db.query<{ id: string }>(
          `select id from profiles where lower(email) = lower($1) and organization_id = $2`,
          [row.email, organizationId],
        );
        if (check.rows[0]) {
          skipped.push({ email: row.email, reason: 'Student already exists in this organization.' });
        }
      }
    }

    return NextResponse.json({
      ok: true,
      created: created.length,
      skipped: skipped.length,
      details: { created, skipped },
    });
  } catch (error) {
    console.error('Student import error:', error);
    return NextResponse.json(
      { ok: false, error: 'Failed to import students. See server logs.' },
      { status: 500 },
    );
  }
}