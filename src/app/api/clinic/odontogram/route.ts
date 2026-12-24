import { NextResponse } from 'next/server';
import { parseSearchParamsObject } from '@/lib/pagination';
import { enforceCsrfAndOrigin, getClientIp } from '@/modules/auth/http';
import { handleApiError, jsonOk, requireClinicApiPrincipal } from '@/modules/auth/request-context';
import { addOdontogramEntry, listPatientOdontogramHistory } from '@/modules/clinical/service';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const principal = await requireClinicApiPrincipal(request);
    const query = parseSearchParamsObject(request.url);
    return jsonOk(await listPatientOdontogramHistory(principal, query.patientId ?? ''));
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
    return jsonOk(await addOdontogramEntry(principal, body, getClientIp(request)), 201);
  } catch (err) {
    return handleApiError(err);
  }
}
