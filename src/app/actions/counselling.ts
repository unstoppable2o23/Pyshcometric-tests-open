'use server';

/**
 * Counselling workflow actions.
 *
 * Every note is written by a human counsellor. These actions never compose an
 * observation, and the DAL records a new version on every save so an approved
 * report can be reproduced with the exact notes it was signed against.
 */
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { resolveActor, AuthorizationError } from '@/server/dal/actor';
import {
  approveCounsellorReport,
  ensureIntegratedReport,
  saveCounsellorNotes,
  withdrawApproval,
} from '@/server/dal/reports';
import { renderReportDocument, renderReportsForSession } from '@/server/reports/render';

export interface ActionResult<T> {
  ok: boolean;
  error?: string;
  data?: T;
}

function describe(err: unknown): string {
  if (err instanceof AuthorizationError) {
    return err.reason === 'unauthenticated'
      ? 'Please sign in again.'
      : err.reason === 'forbidden'
        ? 'Only a counsellor can do that.'
        : 'That attempt is not available.';
  }
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}

async function counsellor() {
  const resolved = await resolveActor();
  if (!resolved.ok) throw new AuthorizationError('unauthenticated');
  if (resolved.actor.role !== 'counsellor' && resolved.actor.role !== 'admin') {
    throw new AuthorizationError('forbidden');
  }
  return resolved.actor;
}

const notesSchema = z.object({
  initialObservations: z.string().max(8000).default(''),
  studentDiscussion: z.string().max(8000).default(''),
  parentFeedback: z.string().max(8000).default(''),
  academicBackground: z.string().max(8000).default(''),
  additionalStrengths: z.string().max(8000).default(''),
  explorationAreas: z.string().max(8000).default(''),
  recommendations: z.string().max(8000).default(''),
  followUpPlan: z.string().max(8000).default(''),
  conclusion: z.string().max(8000).default(''),
});

export async function saveNotesAction(
  sessionId: string,
  input: z.input<typeof notesSchema>,
): Promise<ActionResult<{ version: number }>> {
  try {
    const actor = await counsellor();
    const parsed = notesSchema.parse(input);
    const notes = await saveCounsellorNotes(actor, z.string().uuid().parse(sessionId), parsed);

    // The counsellor copy is a working document; refresh it so the latest notes
    // are what the counsellor downloads next.
    await renderReportsForSession(sessionId).catch((error) => {
      console.error('report refresh after notes failed', error);
    });

    revalidatePath('/counsellor');
    revalidatePath(`/results/${sessionId}`);
    return { ok: true, data: { version: notes.version } };
  } catch (err) {
    return { ok: false, error: describe(err) };
  }
}

const approvalSchema = z.object({
  notesVersion: z.number().int().positive(),
  designation: z.string().max(200).default(''),
  signatureText: z.string().max(200).default(''),
});

export async function approveReportAction(
  sessionId: string,
  input: z.input<typeof approvalSchema>,
): Promise<ActionResult<{ status: string }>> {
  try {
    const actor = await counsellor();
    const parsed = approvalSchema.parse(input);
    const approval = await approveCounsellorReport(
      actor,
      z.string().uuid().parse(sessionId),
      parsed,
    );

    await renderReportsForSession(sessionId).catch((error) => {
      console.error('report refresh after approval failed', error);
    });

    revalidatePath('/counsellor');
    revalidatePath(`/results/${sessionId}`);
    return { ok: true, data: { status: approval.status } };
  } catch (err) {
    return { ok: false, error: describe(err) };
  }
}

export async function withdrawApprovalAction(sessionId: string): Promise<ActionResult<null>> {
  try {
    const actor = await counsellor();
    await withdrawApproval(actor, z.string().uuid().parse(sessionId));
    await renderReportsForSession(sessionId).catch((error) => {
      console.error('report refresh after withdrawal failed', error);
    });
    revalidatePath('/counsellor');
    return { ok: true, data: null };
  } catch (err) {
    return { ok: false, error: describe(err) };
  }
}

export async function integratedReportAction(
  sessionId: string,
): Promise<ActionResult<{ documentId: string; reference: string }>> {
  try {
    const actor = await counsellor();
    const documentId = await ensureIntegratedReport(actor, z.string().uuid().parse(sessionId));
    const outcome = await renderReportDocument(documentId);
    revalidatePath('/counsellor');
    revalidatePath(`/results/${sessionId}`);
    return { ok: true, data: { documentId, reference: outcome.reference } };
  } catch (err) {
    return { ok: false, error: describe(err) };
  }
}

export async function regenerateSessionReportsAction(
  sessionId: string,
): Promise<ActionResult<{ rendered: number; failed: number }>> {
  try {
    await counsellor();
    const result = await renderReportsForSession(z.string().uuid().parse(sessionId));
    revalidatePath('/counsellor');
    revalidatePath(`/results/${sessionId}`);
    return {
      ok: true,
      data: { rendered: result.outcomes.length, failed: result.failures.length },
    };
  } catch (err) {
    return { ok: false, error: describe(err) };
  }
}
