'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch } from '@/lib/api-client';
import { Button, Input } from '@/components/ui/primitives';
import { ErrorState } from '@/components/ui/feedback';

export interface LoginFormLabels {
  clinicSlug: string;
  email: string;
  password: string;
  submitLogin: string;
  invalidError: string;
}

export function LoginForm({
  locale,
  labels,
}: {
  locale: string;
  labels: LoginFormLabels;
}) {
  const router = useRouter();
  const [clinicSlug, setClinicSlug] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    // Ensure signed CSRF cookie is minted before state-changing POST.
    await fetch('/api/auth/session', { method: 'GET', credentials: 'same-origin' });

    const res = await apiFetch<{ authenticated: boolean; totpRequired: boolean }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({
          clinicSlug: clinicSlug.trim(),
          email: email.trim(),
          password,
        }),
      },
    );

    setSubmitting(false);
    if (!res.ok) {
      setError(res.error.message || labels.invalidError);
      return;
    }

    if (res.data.totpRequired) {
      router.push(`/${locale}/2fa`);
      return;
    }
    router.push(`/${locale}/dashboard`);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {error && <ErrorState title={labels.invalidError} description={error} />}
      <Input
        name="clinicSlug"
        label={labels.clinicSlug}
        autoComplete="organization"
        value={clinicSlug}
        onChange={(e) => setClinicSlug(e.target.value)}
        required
      />
      <Input
        name="email"
        type="email"
        label={labels.email}
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <Input
        name="password"
        type="password"
        label={labels.password}
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      <Button type="submit" disabled={submitting} className="w-full">
        {labels.submitLogin}
      </Button>
    </form>
  );
}
