import { z } from 'zod';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  search: z.string().trim().max(120).optional().default(''),
  sortBy: z.string().trim().max(64).optional(),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: PageMeta;
}

export function computeOffset(page: number, pageSize: number): number {
  const safePage = Math.max(1, Math.floor(page));
  const safeSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(pageSize)));
  return (safePage - 1) * safeSize;
}

export function buildPageMeta(total: number, page: number, pageSize: number): PageMeta {
  const safeTotal = Math.max(0, Math.floor(total));
  const safeSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(pageSize)));
  const totalPages = Math.max(1, Math.ceil(safeTotal / safeSize));
  const safePage = Math.min(Math.max(1, Math.floor(page)), totalPages);
  return {
    page: safePage,
    pageSize: safeSize,
    total: safeTotal,
    totalPages,
    hasNext: safePage < totalPages,
    hasPrev: safePage > 1,
  };
}

/**
 * Strictly maps a requested sort key against a server-side allow-list.
 * Prevents arbitrary column sorting or SQL injection.
 */
export function resolveSortColumn<TColumn>(
  allowList: Readonly<Record<string, TColumn>>,
  requestedKey: string | undefined,
  fallbackKey: string,
): TColumn {
  if (requestedKey && Object.prototype.hasOwnProperty.call(allowList, requestedKey)) {
    return allowList[requestedKey] as TColumn;
  }
  return allowList[fallbackKey] as TColumn;
}

export function parseSearchParamsObject(url: string): Record<string, string> {
  const parsed = new URL(url, 'http://localhost');
  const out: Record<string, string> = {};
  parsed.searchParams.forEach((value, key) => {
    out[key] = value;
  });
  return out;
}
