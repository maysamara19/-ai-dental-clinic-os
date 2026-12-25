import { NextResponse } from 'next/server';
import { enforceCsrfAndOrigin, getClientIp } from '@/modules/auth/http';
import { handleApiError, jsonOk, requireClinicApiPrincipal } from '@/modules/auth/request-context';
import {
  createKnowledgeDraft,
  listAllKnowledgeEntries,
  listApprovedKnowledgeEntries,
} from '@/modules/ai-assistant/service';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const principal = await requireClinicApiPrincipal(request);
    const url = new URL(request.url);
    const includeDrafts = url.searchParams.get('includeDrafts') === '1';
    const items = includeDrafts
      ? await listAllKnowledgeEntries(principal)
      : await listApprovedKnowledgeEntries(principal);
    return jsonOk(items);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;
  try {
    const principal = await requireClinicApiPrincipal(request);
    const body: unknown = await request.json();
    return jsonOk(await createKnowledgeDraft(principal, body, getClientIp(request)), 201);
  } catch (err) {
    return handleApiError(err);
  }
}
