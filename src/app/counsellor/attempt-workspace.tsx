'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import {
  approveReportAction,
  integratedReportAction,
  regenerateSessionReportsAction,
  saveNotesAction,
  withdrawApprovalAction,
} from '@/app/actions/counselling';

export interface AttemptWorkspaceProps {
  sessionId: string;
  studentName: string;
  assessmentTitle: string;
  reference: string | null;
  submittedAt: string | null;
  notes: {
    version: number;
    initialObservations: string;
    studentDiscussion: string;
    parentFeedback: string;
    academicBackground: string;
    additionalStrengths: string;
    explorationAreas: string;
    recommendations: string;
    followUpPlan: string;
    conclusion: string;
    updatedAt: string;
  } | null;
  approval: {
    status: string;
    notesVersion: number;
    counsellorName: string;
    designation: string | null;
    approvedAt: string | null;
    signatureText: string | null;
  } | null;
  documents: { id: string; kind: string; reference: string; status: string }[];
}

const FIELDS: { key: keyof NoteFields; label: string; hint: string }[] = [
  { key: 'initialObservations', label: 'Initial observations', hint: 'What you noticed in the score profile and the student’s presentation.' },
  { key: 'studentDiscussion', label: 'Student discussion', hint: 'What the student said about the result, including disagreement.' },
  { key: 'academicBackground', label: 'Academic background', hint: 'Relevant subject history and current performance.' },
  { key: 'additionalStrengths', label: 'Additional strengths', hint: 'Strengths not captured by the paper.' },
  { key: 'explorationAreas', label: 'Exploration areas', hint: 'Directions worth testing through experience.' },
  { key: 'recommendations', label: 'Recommendations', hint: 'Concrete next steps you discussed with the student.' },
  { key: 'followUpPlan', label: 'Follow-up plan', hint: 'Who does what, and when you will review it.' },
  { key: 'parentFeedback', label: 'Parent feedback', hint: 'Only what the family actually said; leave blank if not discussed.' },
  { key: 'conclusion', label: 'Conclusion', hint: 'Your professional conclusion for this attempt.' },
];

interface NoteFields {
  initialObservations: string;
  studentDiscussion: string;
  parentFeedback: string;
  academicBackground: string;
  additionalStrengths: string;
  explorationAreas: string;
  recommendations: string;
  followUpPlan: string;
  conclusion: string;
}

function initialFields(notes: AttemptWorkspaceProps['notes']): NoteFields {
  return {
    initialObservations: notes?.initialObservations ?? '',
    studentDiscussion: notes?.studentDiscussion ?? '',
    parentFeedback: notes?.parentFeedback ?? '',
    academicBackground: notes?.academicBackground ?? '',
    additionalStrengths: notes?.additionalStrengths ?? '',
    explorationAreas: notes?.explorationAreas ?? '',
    recommendations: notes?.recommendations ?? '',
    followUpPlan: notes?.followUpPlan ?? '',
    conclusion: notes?.conclusion ?? '',
  };
}

export function AttemptWorkspace(props: AttemptWorkspaceProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [fields, setFields] = useState<NoteFields>(() => initialFields(props.notes));
  const [version, setVersion] = useState<number>(props.notes?.version ?? 0);
  const [designation, setDesignation] = useState(props.approval?.designation ?? '');
  const [signature, setSignature] = useState(props.approval?.signatureText ?? '');
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [integratedId, setIntegratedId] = useState<string | null>(
    props.documents.find((document) => document.kind === 'integrated')?.id ?? null,
  );

  const approved = props.approval?.status === 'approved';

  const setField = (key: keyof NoteFields, value: string) =>
    setFields((current) => ({ ...current, [key]: value }));

  return (
    <div className="mt-4 border-t border-slate-200 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          {version > 0 ? `Notes version ${version}` : 'No observations recorded yet'}
          {props.notes?.updatedAt ? ` · updated ${new Date(props.notes.updatedAt).toLocaleDateString('en-IN')}` : ''}
        </span>
        <span className={approved ? 'font-medium text-emerald-700' : 'font-medium text-amber-700'}>
          {approved
            ? `Approved by ${props.approval?.counsellorName}${props.approval?.approvedAt ? ` on ${new Date(props.approval.approvedAt).toLocaleDateString('en-IN')}` : ''}`
            : 'Not yet approved'}
        </span>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {FIELDS.map((field) => (
          <label key={field.key} className="block">
            <span className="block text-xs font-medium text-slate-700">{field.label}</span>
            <textarea
              value={fields[field.key]}
              onChange={(event) => setField(field.key, event.target.value)}
              rows={2}
              disabled={pending}
              placeholder={field.hint}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-60"
            />
          </label>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setMessage(null);
              const result = await saveNotesAction(props.sessionId, fields);
              if (!result.ok) {
                setMessage({ kind: 'error', text: result.error ?? 'Could not save notes.' });
                return;
              }
              setVersion(result.data?.version ?? version + 1);
              setMessage({ kind: 'ok', text: 'Observations saved as a new version.' });
              router.refresh();
            })
          }
          className="rounded-md bg-navy px-4 py-2 text-sm font-semibold text-white hover:bg-navy-700 disabled:opacity-60"
        >
          {pending ? 'Working…' : 'Save observations'}
        </button>

        <button
          type="button"
          disabled={pending || version === 0}
          onClick={() =>
            startTransition(async () => {
              setMessage(null);
              const result = await approveReportAction(props.sessionId, {
                notesVersion: version,
                designation,
                signatureText: signature,
              });
              if (!result.ok) {
                setMessage({ kind: 'error', text: result.error ?? 'Could not approve.' });
                return;
              }
              setMessage({ kind: 'ok', text: 'Report approved and signed off.' });
              router.refresh();
            })
          }
          className="rounded-md bg-teal px-4 py-2 text-sm font-semibold text-white hover:bg-teal-600 disabled:opacity-60"
        >
          Approve & sign off
        </button>

        {approved ? (
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                setMessage(null);
                const result = await withdrawApprovalAction(props.sessionId);
                if (!result.ok) {
                  setMessage({ kind: 'error', text: result.error ?? 'Could not withdraw.' });
                  return;
                }
                setMessage({ kind: 'ok', text: 'Approval withdrawn.' });
                router.refresh();
              })
            }
            className="rounded-md border border-amber-300 px-4 py-2 text-sm font-medium text-amber-800 hover:bg-amber-50 disabled:opacity-60"
          >
            Withdraw approval
          </button>
        ) : null}

        <button
          type="button"
          disabled={pending || version === 0}
          onClick={() =>
            startTransition(async () => {
              setMessage(null);
              const result = await integratedReportAction(props.sessionId);
              if (!result.ok) {
                setMessage({ kind: 'error', text: result.error ?? 'Could not create the integrated report.' });
                return;
              }
              setIntegratedId(result.data?.documentId ?? null);
              setMessage({ kind: 'ok', text: 'Integrated guidance report generated.' });
              router.refresh();
            })
          }
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-navy hover:bg-slate-50 disabled:opacity-60"
        >
          Generate integrated report
        </button>

        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setMessage(null);
              const result = await regenerateSessionReportsAction(props.sessionId);
              if (!result.ok) {
                setMessage({ kind: 'error', text: result.error ?? 'Could not regenerate.' });
                return;
              }
              setMessage({
                kind: 'ok',
                text: `Regenerated ${result.data?.rendered ?? 0} document(s)${result.data?.failed ? `, ${result.data.failed} failed` : ''}.`,
              });
              router.refresh();
            })
          }
          className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          Regenerate documents
        </button>
      </div>

      {message ? (
        <p
          role="status"
          className={`mt-3 rounded-md p-3 text-sm ${
            message.kind === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'
          }`}
        >
          {message.text}
        </p>
      ) : null}

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="block text-xs font-medium text-slate-700">Designation on sign-off</span>
          <input
            value={designation}
            onChange={(event) => setDesignation(event.target.value)}
            disabled={pending}
            placeholder="School Counsellor"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-60"
          />
        </label>
        <label className="block">
          <span className="block text-xs font-medium text-slate-700">Signature note</span>
          <input
            value={signature}
            onChange={(event) => setSignature(event.target.value)}
            disabled={pending}
            placeholder="Signed electronically"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-60"
          />
        </label>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        {props.documents.map((document) => (
          <a
            key={document.id}
            href={`/api/report-documents/${document.id}`}
            className={`rounded-md px-3 py-1.5 font-medium ${
              document.status === 'ready'
                ? 'border border-slate-300 text-navy hover:bg-slate-50'
                : 'bg-slate-100 text-slate-500'
            }`}
            aria-disabled={document.status !== 'ready'}
          >
            {document.kind === 'student'
              ? 'Student PDF'
              : document.kind === 'counsellor'
                ? 'Counsellor PDF'
                : document.kind === 'parent'
                  ? 'Parent summary'
                  : 'Integrated report'}
            {document.status !== 'ready' ? ' (processing)' : ''}
          </a>
        ))}
        {integratedId && !props.documents.some((document) => document.kind === 'integrated') ? (
          <a
            href={`/api/report-documents/${integratedId}`}
            className="rounded-md border border-slate-300 px-3 py-1.5 font-medium text-navy hover:bg-slate-50"
          >
            Integrated report
          </a>
        ) : null}
        <a
          href={`/results/${props.sessionId}`}
          className="rounded-md border border-slate-300 px-3 py-1.5 font-medium text-royal hover:bg-slate-50"
        >
          Open result page
        </a>
      </div>
    </div>
  );
}
