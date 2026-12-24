import { NextResponse } from 'next/server';
import { handleApiError, jsonOk, requireClinicApiPrincipal } from '@/modules/auth/request-context';
import { getClinicSubscriptionOverview } from '@/modules/subscriptions/clinic-service';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const principal = await requireClinicApiPrincipal(request);
    return jsonOk(await getClinicSubscriptionOverview(principal));
  } catch (err) {
    return handleApiError(err);
  }
}
