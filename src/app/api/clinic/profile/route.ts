import { NextResponse } from 'next/server';
import { enforceCsrfAndOrigin, getClientIp } from '@/modules/auth/http';
import { handleApiError, jsonOk, requireClinicApiPrincipal } from '@/modules/auth/request-context';
import { getClinicProfile, updateClinicProfile } from '@/modules/clinic/service';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const principal = await requireClinicApiPrincipal(request);
    return jsonOk(await getClinicProfile(principal));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;
  try {
    const principal = await requireClinicApiPrincipal(request);
    const body: unknown = await request.json();
    return jsonOk(await updateClinicProfile(principal, body, getClientIp(request)));
  } catch (err) {
    return handleApiError(err);
  }
}
