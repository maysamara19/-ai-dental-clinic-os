import { NextResponse } from 'next/server';
import { enforceCsrfAndOrigin, getClientIp } from '@/modules/auth/http';
import { handleApiError, jsonOk, requireClinicApiPrincipal } from '@/modules/auth/request-context';
import { listConversations, postStaffMessage } from '@/modules/messaging/service';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const principal = await requireClinicApiPrincipal(request);
    return jsonOk(await listConversations(principal));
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
    return jsonOk(await postStaffMessage(principal, body, getClientIp(request)), 201);
  } catch (err) {
    return handleApiError(err);
  }
}
