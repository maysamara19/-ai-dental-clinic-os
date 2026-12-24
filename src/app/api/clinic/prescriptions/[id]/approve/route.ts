import { NextResponse } from 'next/server';
import { enforceCsrfAndOrigin, getClientIp } from '@/modules/auth/http';
import { handleApiError, jsonOk, requireClinicApiPrincipal } from '@/modules/auth/request-context';
import { approvePrescription } from '@/modules/clinical/service';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;
  try {
    const principal = await requireClinicApiPrincipal(request);
    const { id } = await context.params;
    return jsonOk(await approvePrescription(principal, id, getClientIp(request)));
  } catch (err) {
    return handleApiError(err);
  }
}
