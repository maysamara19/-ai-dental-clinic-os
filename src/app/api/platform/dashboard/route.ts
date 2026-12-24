import { NextResponse } from 'next/server';
import { handleApiError, jsonOk, requirePlatformApiPrincipal } from '@/modules/auth/request-context';
import { getPlatformDashboard } from '@/modules/platform/service';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    await requirePlatformApiPrincipal(request);
    return jsonOk(await getPlatformDashboard());
  } catch (err) {
    return handleApiError(err);
  }
}
