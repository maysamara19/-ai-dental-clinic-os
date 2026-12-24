import { NextResponse } from 'next/server';
import { enforceCsrfAndOrigin, getClientIp } from '@/modules/auth/http';
import { handleApiError, jsonOk, requireClinicApiPrincipal } from '@/modules/auth/request-context';
import { getAppointmentById, updateAppointment } from '@/modules/appointments/service';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const principal = await requireClinicApiPrincipal(request);
    const { id } = await context.params;
    return jsonOk(await getAppointmentById(principal, id));
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;
  try {
    const principal = await requireClinicApiPrincipal(request);
    const { id } = await context.params;
    const body: unknown = await request.json();
    return jsonOk(await updateAppointment(principal, id, body, getClientIp(request)));
  } catch (err) {
    return handleApiError(err);
  }
}
