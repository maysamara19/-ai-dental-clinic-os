import { NextResponse } from 'next/server';
import { enforceCsrfAndOrigin, getClientIp } from '@/modules/auth/http';
import { handleApiError, jsonOk, requireClinicApiPrincipal } from '@/modules/auth/request-context';
import { recordStockMovement } from '@/modules/inventory/service';

export async function POST(request: Request): Promise<NextResponse> {
  const csrfError = enforceCsrfAndOrigin(request);
  if (csrfError) return csrfError;
  try {
    const principal = await requireClinicApiPrincipal(request);
    const body: unknown = await request.json();
    return jsonOk(await recordStockMovement(principal, body, getClientIp(request)), 201);
  } catch (err) {
    return handleApiError(err);
  }
}
