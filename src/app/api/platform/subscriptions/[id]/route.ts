import { NextResponse } from 'next/server';
import { enforceCsrfAndOrigin, getClientIp } from '@/modules/auth/http';
import { handleApiError, jsonOk, requirePlatformApiPrincipal } from '@/modules/auth/request-context';
import { transitionPlatformSubscription } from '@/modules/platform/service';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;
  try {
    const principal = await requirePlatformApiPrincipal(request, { requireSuperAdmin: true });
    const { id } = await context.params;
    const body: unknown = await request.json();
    return jsonOk(await transitionPlatformSubscription(principal, id, body, getClientIp(request)));
  } catch (err) {
    return handleApiError(err);
  }
}
