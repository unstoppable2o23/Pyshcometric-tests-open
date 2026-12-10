import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireAdminActor } from '@/server/dal/actor';
import { loadAdminDashboard } from '@/server/dal/dashboard';
import { SignOutButton } from '@/components/sign-out';
import { BrandingForm, RetentionForm } from './settings-panel';

export const metadata = { title: 'Administration' };
export const dynamic = 'force-dynamic';

export default async function AdminDashboardPage() {
  const actor = await requireAdminActor().catch(() => redirect('/signin?next=/admin'));
  const dashboard = await loadAdminDashboard(actor);

  return (
    <main className="mx-auto max-w-6xl px-5 py-10">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-royal">Administrator</p>
          <h1 className="mt-1 text-2xl font-semibold text-navy">Platform administration</h1>
          <p className="text-sm text-slate-600">
            Catalogue integrity, institutional branding, retention and access.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/counsellor"
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Counsellor view
          </Link>
          <Link
            href="/admin/teachers"
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Staff accounts
          </Link>
          <SignOutButton />
        </div>
      </header>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {[
          ['Institutions', dashboard.counts.organizations],
          ['Students', dashboard.counts.students],
          ['Staff', dashboard.counts.staff],
          ['Assessments', dashboard.counts.assessments],
          ['Questions', dashboard.counts.questions],
          ['Attempts', dashboard.counts.sessions],
          ['Reports', dashboard.counts.documents],
        ].map(([label, value]) => (
          <div key={String(label)} className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-1 text-2xl font-semibold text-navy">{value}</p>
          </div>
        ))}
      </div>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-navy">Published catalogue</h2>
        <p className="mt-1 text-sm text-slate-600">
          Nine authored assessments, 809 questions in total. A published version never changes in
          place; edited content creates a new version so historical attempts remain reproducible.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-2 pr-4">Assessment</th>
                <th className="py-2 pr-4">Slug</th>
                <th className="py-2 pr-4">Version</th>
                <th className="py-2 pr-4">Questions</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {dashboard.catalogue.map((entry) => (
                <tr key={entry.slug} className="border-b border-slate-100 last:border-0">
                  <td className="py-2 pr-4 font-medium text-navy">{entry.title}</td>
                  <td className="py-2 pr-4 font-mono text-xs text-slate-500">{entry.slug}</td>
                  <td className="py-2 pr-4 text-slate-600">v{entry.version}</td>
                  <td className="py-2 pr-4 text-slate-600">{entry.questions}</td>
                  <td className="py-2 capitalize text-slate-600">{entry.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-navy">Institutional branding</h2>
        <p className="mt-1 max-w-2xl text-sm text-slate-600">
          These values appear on every PDF for the institution. Changing the template version is
          recorded on newly generated reports, so a historical document still names the version it
          used.
        </p>

        <div className="mt-4 space-y-6">
          {dashboard.institutions.map((institution) => (
            <div key={institution.organizationId} className="rounded-md border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-medium text-navy">{institution.organizationName}</h3>
                <span className="text-xs text-slate-500">Template v{institution.templateVersion}</span>
              </div>
              <BrandingForm
                initial={{
                  organizationId: institution.organizationId,
                  organizationName: institution.organizationName,
                  institutionName: institution.institutionName ?? '',
                  address: institution.address ?? '',
                  contactEmail: institution.contactEmail ?? '',
                  contactPhone: institution.contactPhone ?? '',
                  website: institution.website ?? '',
                  primaryColor: institution.primaryColor,
                  accentColor: institution.accentColor,
                  reportCoverTitle: institution.reportCoverTitle ?? '',
                  footerText: institution.footerText ?? '',
                  confidentialityText: institution.confidentialityText ?? '',
                  counsellorDesignation: institution.counsellorDesignation ?? '',
                  authorisedSignatory: institution.authorisedSignatory ?? '',
                  templateVersion: institution.templateVersion,
                  assessmentRetentionMonths: institution.assessmentRetentionMonths,
                  reportRetentionMonths: institution.reportRetentionMonths,
                }}
              />

              <div className="mt-5 border-t border-slate-200 pt-4">
                <h4 className="text-sm font-semibold text-navy">Retention policy</h4>
                <RetentionForm
                  initial={{
                    organizationId: institution.organizationId,
                    organizationName: institution.organizationName,
                    institutionName: institution.institutionName ?? '',
                    address: institution.address ?? '',
                    contactEmail: institution.contactEmail ?? '',
                    contactPhone: institution.contactPhone ?? '',
                    website: institution.website ?? '',
                    primaryColor: institution.primaryColor,
                    accentColor: institution.accentColor,
                    reportCoverTitle: institution.reportCoverTitle ?? '',
                    footerText: institution.footerText ?? '',
                    confidentialityText: institution.confidentialityText ?? '',
                    counsellorDesignation: institution.counsellorDesignation ?? '',
                    authorisedSignatory: institution.authorisedSignatory ?? '',
                    templateVersion: institution.templateVersion,
                    assessmentRetentionMonths: institution.assessmentRetentionMonths,
                    reportRetentionMonths: institution.reportRetentionMonths,
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-navy">Recent audit activity</h2>
        {dashboard.recentAudit.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">No audit entries yet.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-sm">
            {dashboard.recentAudit.map((entry, index) => (
              <li key={`${entry.createdAt.toISOString()}-${index}`} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2 last:border-0">
                <span className="font-medium text-navy">{entry.action}</span>
                <span className="text-slate-500">
                  {entry.entityType}
                  {entry.actorRole ? ` · ${entry.actorRole}` : ''} ·{' '}
                  {entry.createdAt.toLocaleString('en-IN')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-6 text-xs leading-relaxed text-slate-500">
        No AI, language model or generative service is used anywhere in this platform. Scores come
        from fixed keys and arithmetic over stored responses; narrative text comes from authored,
        versioned templates.
      </p>
    </main>
  );
}
