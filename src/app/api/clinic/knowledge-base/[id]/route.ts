import { NextResponse } from 'next/server';
import { enforceCsrfAndOrigin, getClientIp } from '@/modules/auth/http';
import { handleApiError, jsonOk, requireClinicApiPrincipal } from '@/modules/auth/request-context';
import { approveKnowledgeEntry, deleteKnowledgeEntry } from '@/modules/ai-assistant/service';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;
  try {
    const principal = await requireClinicApiPrincipal(request);
    const { id } = await context.params;
    return jsonOk(await approveKnowledgeEntry(principal, id, getClientIp(request)));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;
  try {
    const principal = await requireClinicApiPrincipal(request);
    const { id } = await context.params;
    return jsonOk(await deleteKnowledgeEntry(principal, id, getClientIp(request)));
  } catch (err) {
    return handleApiError(err);
  }
}
