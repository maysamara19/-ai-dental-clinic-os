import { NextResponse } from 'next/server';
import { handleApiError, jsonOk, requireClinicApiPrincipal } from '@/modules/auth/request-context';
import { getClinicDashboard } from '@/modules/dashboard/service';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const principal = await requireClinicApiPrincipal(request);
    return jsonOk(await getClinicDashboard(principal));
  } catch (err) {
    return handleApiError(err);
  }
}
