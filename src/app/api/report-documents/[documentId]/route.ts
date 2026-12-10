/**
 * Authenticated download for a versioned report document.
 *
 * The bytes live in `report_documents.content`; this route re-checks the actor
 * and the audience rule on every request. A student can only fetch their own
 * student copy, a parent only a linked child's parent summary, and staff only
 * documents in their own institution.
 */
import { NextResponse } from 'next/server';
import { resolveActor } from '@/server/dal/actor';
import { downloadReportDocument } from '@/server/dal/reports';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ documentId: string }> },
): Promise<NextResponse> {
  const { documentId } = await params;

  const resolved = await resolveActor();
  if (!resolved.ok) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  }

  try {
    const { reference, bytes } = await downloadReportDocument(resolved.actor, documentId);
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(bytes.byteLength),
        // Inline keeps the reference visible in the browser tab.
        'Content-Disposition': `inline; filename="${reference}.pdf"`,
        'Cache-Control': 'private, no-store, max-age=0',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    // Every failure is reported as not-found so a document id cannot be probed
    // for existence across tenants.
    return NextResponse.json({ error: 'Report not available' }, { status: 404 });
  }
}
