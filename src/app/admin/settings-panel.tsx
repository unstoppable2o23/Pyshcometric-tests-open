'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { saveBrandingAction, saveRetentionAction } from '@/app/actions/admin';

export interface InstitutionFormValues {
  organizationId: string;
  organizationName: string;
  institutionName: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
  website: string;
  primaryColor: string;
  accentColor: string;
  reportCoverTitle: string;
  footerText: string;
  confidentialityText: string;
  counsellorDesignation: string;
  authorisedSignatory: string;
  templateVersion: number;
  assessmentRetentionMonths: number;
  reportRetentionMonths: number;
}

function Field({
  label,
  value,
  onChange,
  disabled,
  type = 'text',
  placeholder,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  disabled: boolean;
  type?: string;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-slate-700">{label}</span>
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        placeholder={placeholder}
        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-60"
      />
    </label>
  );
}

export function BrandingForm({ initial }: { initial: InstitutionFormValues }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [values, setValues] = useState(initial);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  const set = (key: keyof InstitutionFormValues, value: string) =>
    setValues((current) => ({ ...current, [key]: value }));

  return (
    <form
      className="mt-4"
      action={() =>
        startTransition(async () => {
          setMessage(null);
          const result = await saveBrandingAction({
            organizationId: values.organizationId,
            institutionName: values.institutionName,
            address: values.address,
            contactEmail: values.contactEmail,
            contactPhone: values.contactPhone,
            website: values.website,
            primaryColor: values.primaryColor,
            accentColor: values.accentColor,
            reportCoverTitle: values.reportCoverTitle,
            footerText: values.footerText,
            confidentialityText: values.confidentialityText,
            counsellorDesignation: values.counsellorDesignation,
            authorisedSignatory: values.authorisedSignatory,
            templateVersion: Number(values.templateVersion),
          });
          if (!result.ok) {
            setMessage({ kind: 'error', text: result.error ?? 'Could not save branding.' });
            return;
          }
          setMessage({ kind: 'ok', text: 'Branding saved. New reports use these values.' });
          router.refresh();
        })
      }
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Institution name on report" value={values.institutionName} onChange={(v) => set('institutionName', v)} disabled={pending} />
        <Field label="Report cover title" value={values.reportCoverTitle} onChange={(v) => set('reportCoverTitle', v)} disabled={pending} placeholder="Psychometric Guidance Report" />
        <Field label="Address" value={values.address} onChange={(v) => set('address', v)} disabled={pending} />
        <Field label="Website" value={values.website} onChange={(v) => set('website', v)} disabled={pending} />
        <Field label="Contact email" value={values.contactEmail} onChange={(v) => set('contactEmail', v)} disabled={pending} type="email" />
        <Field label="Contact phone" value={values.contactPhone} onChange={(v) => set('contactPhone', v)} disabled={pending} />
        <Field label="Primary colour" value={values.primaryColor} onChange={(v) => set('primaryColor', v)} disabled={pending} placeholder="#172554" />
        <Field label="Accent colour" value={values.accentColor} onChange={(v) => set('accentColor', v)} disabled={pending} placeholder="#0F766E" />
        <Field label="Counsellor designation" value={values.counsellorDesignation} onChange={(v) => set('counsellorDesignation', v)} disabled={pending} placeholder="School Counsellor" />
        <Field label="Authorised signatory" value={values.authorisedSignatory} onChange={(v) => set('authorisedSignatory', v)} disabled={pending} />
        <Field label="Footer text" value={values.footerText} onChange={(v) => set('footerText', v)} disabled={pending} />
        <Field label="Template version" value={values.templateVersion} onChange={(v) => set('templateVersion', v)} disabled={pending} type="number" />
      </div>

      <label className="mt-3 block">
        <span className="block text-xs font-medium text-slate-700">Confidentiality note</span>
        <textarea
          value={values.confidentialityText}
          onChange={(event) => set('confidentialityText', event.target.value)}
          disabled={pending}
          rows={2}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-60"
        />
      </label>

      {message ? (
        <p className={`mt-3 rounded-md p-3 text-sm ${message.kind === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
          {message.text}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="mt-3 rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy-700 disabled:opacity-60"
      >
        {pending ? 'Saving…' : 'Save branding'}
      </button>
    </form>
  );
}

export function RetentionForm({ initial }: { initial: InstitutionFormValues }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [assessmentMonths, setAssessmentMonths] = useState(String(initial.assessmentRetentionMonths));
  const [reportMonths, setReportMonths] = useState(String(initial.reportRetentionMonths));
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  return (
    <form
      className="mt-4 flex flex-wrap items-end gap-3"
      action={() =>
        startTransition(async () => {
          setMessage(null);
          const result = await saveRetentionAction({
            organizationId: initial.organizationId,
            assessmentRetentionMonths: Number(assessmentMonths),
            reportRetentionMonths: Number(reportMonths),
          });
          if (!result.ok) {
            setMessage({ kind: 'error', text: result.error ?? 'Could not save retention.' });
            return;
          }
          setMessage({ kind: 'ok', text: 'Retention policy saved.' });
          router.refresh();
        })
      }
    >
      <label className="block">
        <span className="block text-xs font-medium text-slate-700">Assessment retention (months)</span>
        <input
          type="number"
          min={1}
          max={1200}
          value={assessmentMonths}
          onChange={(event) => setAssessmentMonths(event.target.value)}
          disabled={pending}
          className="mt-1 w-40 rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-60"
        />
      </label>
      <label className="block">
        <span className="block text-xs font-medium text-slate-700">Report retention (months)</span>
        <input
          type="number"
          min={1}
          max={1200}
          value={reportMonths}
          onChange={(event) => setReportMonths(event.target.value)}
          disabled={pending}
          className="mt-1 w-40 rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-60"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-navy hover:bg-slate-50 disabled:opacity-60"
      >
        {pending ? 'Saving…' : 'Save retention'}
      </button>
      {message ? (
        <p className={`w-full rounded-md p-3 text-sm ${message.kind === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
          {message.text}
        </p>
      ) : null}
    </form>
  );
}
