import { NextResponse } from 'next/server';
import { parseSearchParamsObject } from '@/lib/pagination';
import { enforceCsrfAndOrigin, getClientIp } from '@/modules/auth/http';
import { handleApiError, jsonOk, requirePlatformApiPrincipal } from '@/modules/auth/request-context';
import { listPlatformClinics, onboardClinicTransactional } from '@/modules/platform/service';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    await requirePlatformApiPrincipal(request);
    const query = parseSearchParamsObject(request.url);
    return jsonOk(await listPlatformClinics(query));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;
  try {
    const principal = await requirePlatformApiPrincipal(request, { requireSuperAdmin: true });
    const body: unknown = await request.json();
    return jsonOk(await onboardClinicTransactional(principal, body, getClientIp(request)), 201);
  } catch (err) {
    return handleApiError(err);
  }
}
