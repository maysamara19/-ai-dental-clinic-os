import { NextResponse } from 'next/server';
import { parseSearchParamsObject } from '@/lib/pagination';
import { handleApiError, jsonOk, requirePlatformApiPrincipal } from '@/modules/auth/request-context';
import { listPlatformSubscriptions } from '@/modules/platform/service';

export async function GET(request: Request): Promise<NextResponse> {
  try {
    await requirePlatformApiPrincipal(request);
    const query = parseSearchParamsObject(request.url);
    return jsonOk(await listPlatformSubscriptions(query));
  } catch (err) {
    return handleApiError(err);
  }
}
