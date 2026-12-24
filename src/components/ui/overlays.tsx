'use client';

import React, { useEffect } from 'react';
import { Button } from './primitives';

export function Dialog({
  open,
  title,
  closeLabel = 'Close',
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  closeLabel?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-modal flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border border-border bg-surface p-5 shadow-elevated">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-foreground">{title}</h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label={closeLabel}>×</Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog open={open} title={title} onClose={onCancel}>
      <p className="mb-4 text-sm text-muted">{description}</p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onCancel}>{cancelLabel}</Button>
        <Button variant="danger" size="sm" onClick={onConfirm}>{confirmLabel}</Button>
      </div>
    </Dialog>
  );
}

export function Drawer({
  open,
  title,
  closeLabel = 'Close',
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  closeLabel?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-drawer flex justify-start bg-slate-950/50" role="dialog" aria-modal="true" aria-label={title}>
      <div className="flex h-full w-72 max-w-[85vw] flex-col border-e border-border bg-surface p-4 shadow-elevated">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <Button variant="ghost" size="sm" onClick={onClose} aria-label={closeLabel}>×</Button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
      <button type="button" className="flex-1" aria-label={closeLabel} onClick={onClose} />
    </div>
  );
}

export function Dropdown({
  trigger,
  children,
}: {
  trigger: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <details className="relative">
      <summary className="list-none cursor-pointer">{trigger}</summary>
      <div className="absolute end-0 z-dropdown mt-1 min-w-[160px] rounded-md border border-border bg-surface p-1 shadow-elevated">
        {children}
      </div>
    </details>
  );
}

export function Tabs({
  tabs,
  activeId,
  onSelect,
}: {
  tabs: readonly { id: string; label: string }[];
  activeId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1 border-b border-border">
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onSelect(tab.id)}
            className={`border-b-2 px-3 py-2 text-sm font-medium transition ${active ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-foreground'}`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

export function Tooltip({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <span title={text} className="inline-flex">
      {children}
    </span>
  );
}
