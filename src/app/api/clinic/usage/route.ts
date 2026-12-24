import { NextResponse } from 'next/server';
import { parseSearchParamsObject } from '@/lib/pagination';
import { handleApiError, jsonOk, requireClinicApiPrincipal } from '@/modules/auth/request-context';
import { getClinicUsageOverview } from '@/modules/subscriptions/clinic-service';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const principal = await requireClinicApiPrincipal(request);
    const query = parseSearchParamsObject(request.url);
    const period = query.periodMonth && /^\d{4}-\d{2}$/.test(query.periodMonth) ? query.periodMonth : undefined;
    return jsonOk(await getClinicUsageOverview(principal, period));
  } catch (err) {
    return handleApiError(err);
  }
}
