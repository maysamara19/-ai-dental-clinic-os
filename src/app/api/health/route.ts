import { NextResponse } from 'next/server';
import { getOrCreateRequestId } from '@/lib/logger';

export const dynamic = 'force-dynamic';

/**
 * GET /api/health
 * Lightweight liveness probe — confirms the Node.js / Next.js process is responsive
 * without touching external dependencies or exposing secrets.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const requestId = getOrCreateRequestId(request);
  const res = NextResponse.json(
    {
      status: 'ok',
      service: 'ai-dental-clinic-os',
      version: process.env.npm_package_version ?? '0.1.0',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      requestId,
    },
    { status: 200 },
  );
  res.headers.set('Cache-Control', 'no-store, max-age=0');
  res.headers.set('X-Request-Id', requestId);
  res.headers.set('X-Content-Type-Options', 'nosniff');
  return res;
}
