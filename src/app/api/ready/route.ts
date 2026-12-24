import { sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { getDb } from '@/db';
import { getOrCreateRequestId, logEvent } from '@/lib/logger';

export const dynamic = 'force-dynamic';

/**
 * GET /api/ready
 * Readiness probe — verifies PostgreSQL connectivity using the restricted app_user pool.
 * Never leaks connection strings, credentials, or stack traces.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const requestId = getOrCreateRequestId(request);
  const start = Date.now();

  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    const durationMs = Date.now() - start;

    const res = NextResponse.json(
      {
        status: 'ready',
        checks: {
          database: 'ok',
        },
        latencyMs: durationMs,
        timestamp: new Date().toISOString(),
        requestId,
      },
      { status: 200 },
    );
    res.headers.set('Cache-Control', 'no-store, max-age=0');
    res.headers.set('X-Request-Id', requestId);
    res.headers.set('X-Content-Type-Options', 'nosniff');
    return res;
  } catch {
    const durationMs = Date.now() - start;
    logEvent({
      level: 'error',
      event: 'readiness.database_unavailable',
      requestId,
      durationMs,
    });

    const res = NextResponse.json(
      {
        status: 'unavailable',
        checks: {
          database: 'error',
        },
        timestamp: new Date().toISOString(),
        requestId,
      },
      { status: 503 },
    );
    res.headers.set('Cache-Control', 'no-store, max-age=0');
    res.headers.set('X-Request-Id', requestId);
    res.headers.set('X-Content-Type-Options', 'nosniff');
    return res;
  }
}
