import Link from 'next/link';
import { getDb } from '@/server/db/client';
import { query } from '@/server/db/client';

export const metadata = { title: 'Counsellor Management' };

export default async function CounsellorsPage() {
  const db = await getDb();

  // Get all profiles with is_organization_counsellor flag
  const rows = await db.query<{
    id: string;
    email: string;
    display_name: string | null;
    is_organization_counsellor: boolean;
    organization_id: string | null;
  }>(`
    select p.id, p.email, p.display_name, p.is_organization_counsellor, p.organization_id
    from profiles p
    where p.role = 'counsellor'
    order by p.display_name
  `);

  const orgRows = await db.query<{
    id: string;
    name: string | null;
  }>(`
    select o.id, o.name from organizations o
  `);

  const orgNames = new Map(
    orgRows.rows.map((r) => [r.id, r.name || 'Unknown']),
  );

  // Build counsellor card HTML strings for display
  const counsellorItems = rows.rows.map((c) => {
    const org = c.organization_id ? orgNames.get(c.organization_id) || 'Unknown' : 'Not assigned';
    return (
      <div
        key={c.id}
        className="rounded-md border border-slate-200 p-4"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-medium text-navy">
            {c.display_name || c.email}
          </span>
          <span className="text-xs text-slate-500">
            {c.is_organization_counsellor ? 'Organization counsellor' : 'Individual counsellor'}
          </span>
        </div>

        <p className="mt-1 text-xs text-slate-500">
          Organization: {org}
        </p>

        <p className="mt-2 text-xs text-slate-500">
          <small>
            Feature: Toggle organization mode. Currently database column only.
          </small>
        </p>
      </div>
    );
  });

  return (
    <main className="mx-auto max-w-2xl px-5 py-14">
      <Link href="/admin" className="text-sm font-medium text-royal hover:underline">
        &larr; Back to administration
      </Link>

      <h1 className="mt-4 text-2xl font-semibold text-navy">Counsellor Management</h1>

      <p className="mt-2 text-sm text-slate-600">
        Manage counsellor accounts. Toggle organization mode for firms with multiple
        counsellors under one organization.
      </p>

      <div className="mt-6">{counsellorItems}</div>

      <div className="mt-6">
        <p className="text-sm text-slate-500">
          Note: The organization counsellor structure requires database-level changes. The
          column is_organization_counsellor has been added to profiles. UI toggle logic
          can be added in a future release.
        </p>
      </div>
    </main>
  );
}