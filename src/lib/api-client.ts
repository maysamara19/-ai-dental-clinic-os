'use client';

const CSRF_COOKIE_NAME = '__dental_csrf';
const CSRF_HEADER_NAME = 'x-csrf-token';

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return part.slice(idx + 1).trim();
      }
    }
  }
  return null;
}

export interface ApiClientError {
  status: number;
  code: string;
  message: string;
}

export type ApiResponse<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: ApiClientError };

/**
 * Same-origin JSON API helper with automatic double-submit CSRF header attachment
 * for state-changing requests. Never logs tokens or sensitive payloads.
 */
export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<ApiResponse<T>> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS') {
    const csrfToken = readCookie(CSRF_COOKIE_NAME);
    if (csrfToken) headers.set(CSRF_HEADER_NAME, csrfToken);
  }

  try {
    const res = await fetch(path, {
      ...init,
      method,
      headers,
      credentials: 'same-origin',
    });
    const text = await res.text();
    let json: unknown = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }
    if (!res.ok) {
      const errObj =
        json && typeof json === 'object' && 'error' in json
          ? (json as { error?: { code?: string; message?: string } }).error
          : undefined;
      return {
        ok: false,
        status: res.status,
        error: {
          status: res.status,
          code: errObj?.code ?? 'REQUEST_FAILED',
          message: errObj?.message ?? `Request failed (${res.status}).`,
        },
      };
    }
    return { ok: true, status: res.status, data: json as T };
  } catch {
    return {
      ok: false,
      status: 0,
      error: {
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Network error. Please try again.',
      },
    };
  }
}
