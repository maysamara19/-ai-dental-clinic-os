import React from 'react';
import { Button } from './primitives';

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded bg-surface-muted ${className}`} />;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-surface px-6 py-10 text-center">
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-md text-xs text-muted">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ title, description, retryLabel, onRetry }: { title: string; description: string; retryLabel?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-lg border border-danger/40 bg-danger/10 p-4 text-start">
      <h3 className="text-sm font-semibold text-danger">{title}</h3>
      <p className="mt-1 text-xs text-foreground">{description}</p>
      {retryLabel && onRetry ? (
        <div className="mt-3">
          <Button variant="outline" size="sm" onClick={onRetry}>{retryLabel}</Button>
        </div>
      ) : null}
    </div>
  );
}

export function LoadingState({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-muted">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      <span>{label}</span>
    </div>
  );
}

export function Toast({ message, tone = 'neutral' }: { message: string; tone?: 'neutral' | 'success' | 'danger' }) {
  const cls =
    tone === 'success'
      ? 'border-success/40 bg-success/10 text-success'
      : tone === 'danger'
        ? 'border-danger/40 bg-danger/10 text-danger'
        : 'border-border bg-surface text-foreground';
  return (
    <div role="status" aria-live="polite" className={`fixed bottom-4 end-4 z-toast rounded-md border px-4 py-2.5 text-sm shadow-elevated ${cls}`}>
      {message}
    </div>
  );
}

export function Breadcrumbs({ items, ariaLabel = 'Breadcrumb' }: { items: readonly { label: string; href?: string }[]; ariaLabel?: string }) {
  return (
    <nav aria-label={ariaLabel} className="flex flex-wrap items-center gap-1.5 text-xs text-muted">
      {items.map((item, idx) => (
        <React.Fragment key={`${item.label}-${idx}`}>
          {idx > 0 ? <span aria-hidden="true">/</span> : null}
          {item.href ? (
            <a href={item.href} className="hover:text-foreground hover:underline">
              {item.label}
            </a>
          ) : (
            <span className="font-medium text-foreground">{item.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}

export function Pagination({
  page,
  totalPages,
  prevLabel,
  nextLabel,
  onChange,
}: {
  page: number;
  totalPages: number;
  prevLabel: string;
  nextLabel: string;
  onChange: (nextPage: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs text-muted">
      <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {prevLabel}
      </Button>
      <span>{page} / {Math.max(1, totalPages)}</span>
      <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        {nextLabel}
      </Button>
    </div>
  );
}
