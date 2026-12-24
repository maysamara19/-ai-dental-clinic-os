import React from 'react';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}

const BUTTON_VARIANTS = {
  primary: 'bg-primary text-primary-foreground hover:opacity-90',
  secondary: 'bg-surface-muted text-foreground hover:bg-border/60',
  outline: 'border border-border bg-surface text-foreground hover:bg-surface-muted',
  ghost: 'text-foreground hover:bg-surface-muted',
  danger: 'bg-red-600 text-white hover:bg-red-700 dark:bg-red-400 dark:text-slate-950 dark:hover:bg-red-300',
} as const;

const BUTTON_SIZES = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-2.5 text-base',
} as const;

export function Button({ variant = 'primary', size = 'md', className = '', type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-[40px] items-center justify-center rounded-md font-medium transition focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]} ${className}`}
      {...props}
    />
  );
}

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function Input({ label, error, id, className = '', ...props }: InputProps) {
  const inputId = id ?? props.name;
  return (
    <div className="space-y-1">
      {label ? (
        <label htmlFor={inputId} className="block text-sm font-medium text-foreground">
          {label}
        </label>
      ) : null}
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        className={`w-full rounded-md border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted disabled:opacity-50 ${error ? 'border-danger' : 'border-border'} ${className}`}
        {...props}
      />
      {error ? <p className="text-xs text-danger" role="alert">{error}</p> : null}
    </div>
  );
}

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export function Textarea({ label, error, id, className = '', ...props }: TextareaProps) {
  const areaId = id ?? props.name;
  return (
    <div className="space-y-1">
      {label ? (
        <label htmlFor={areaId} className="block text-sm font-medium text-foreground">
          {label}
        </label>
      ) : null}
      <textarea
        id={areaId}
        aria-invalid={Boolean(error)}
        className={`w-full rounded-md border bg-surface px-3 py-2 text-sm text-foreground placeholder:text-muted disabled:opacity-50 ${error ? 'border-danger' : 'border-border'} ${className}`}
        {...props}
      />
      {error ? <p className="text-xs text-danger" role="alert">{error}</p> : null}
    </div>
  );
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export function Select({ label, error, id, className = '', children, ...props }: SelectProps) {
  const selectId = id ?? props.name;
  return (
    <div className="space-y-1">
      {label ? (
        <label htmlFor={selectId} className="block text-sm font-medium text-foreground">
          {label}
        </label>
      ) : null}
      <select
        id={selectId}
        aria-invalid={Boolean(error)}
        className={`w-full rounded-md border bg-surface px-3 py-2 text-sm text-foreground disabled:opacity-50 ${error ? 'border-danger' : 'border-border'} ${className}`}
        {...props}
      >
        {children}
      </select>
      {error ? <p className="text-xs text-danger" role="alert">{error}</p> : null}
    </div>
  );
}

export function Checkbox({ label, id, className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const cid = id ?? props.name;
  return (
    <label htmlFor={cid} className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
      <input id={cid} type="checkbox" className={`h-4 w-4 rounded border-border accent-primary ${className}`} {...props} />
      <span>{label}</span>
    </label>
  );
}

export function Radio({ label, id, className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const rid = id ?? props.name;
  return (
    <label htmlFor={rid} className="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
      <input id={rid} type="radio" className={`h-4 w-4 border-border accent-primary ${className}`} {...props} />
      <span>{label}</span>
    </label>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`inline-flex h-6 w-11 items-center rounded-full p-0.5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${checked ? 'bg-primary' : 'bg-border'}`}
    >
      <span className={`h-5 w-5 rounded-full bg-white shadow transition ${checked ? 'translate-x-5 rtl:-translate-x-5' : 'translate-x-0'}`} />
    </button>
  );
}

export function Badge({ tone = 'neutral', children }: { tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'primary'; children: React.ReactNode }) {
  const styles = {
    neutral: 'bg-surface-muted text-foreground',
    primary: 'bg-primary/15 text-primary',
    success: 'bg-success/15 text-success',
    warning: 'bg-warning/15 text-warning',
    danger: 'bg-danger/15 text-danger',
  } as const;
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[tone]}`}>{children}</span>;
}

export function Avatar({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <span aria-hidden="true" className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
      {initials || '?'}
    </span>
  );
}

export function Card({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return <div className={`rounded-lg border border-border bg-surface p-4 shadow-card ${className}`}>{children}</div>;
}

export function CardHeader({ className = '', children }: { className?: string; children: React.ReactNode }) {
  return <div className={`mb-3 flex items-center justify-between gap-2 ${className}`}>{children}</div>;
}

export function CardTitle({ children }: { children: React.ReactNode }) {
  return <h2 className="text-base font-semibold text-foreground">{children}</h2>;
}

export function CardContent({ children }: { children: React.ReactNode }) {
  return <div className="text-sm text-muted">{children}</div>;
}
