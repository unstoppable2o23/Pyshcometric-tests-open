'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { signInAction } from '@/app/actions/auth';

export function PlatformSignInForm({ next }: { next?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : null;

  return (
    <form
      className="mt-6 space-y-4"
      action={() =>
        startTransition(async () => {
          setError(null);
          const result = await signInAction({ email, password });
          if (!result.ok) {
            setError(result.error ?? 'Could not sign in.');
            return;
          }
          router.push(safeNext ?? result.data?.destination ?? '/');
          router.refresh();
        })
      }
    >
      <div>
        <label htmlFor="email" className="block text-xs font-medium text-slate-700">
          Email address
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          disabled={pending}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-60"
        />
      </div>
      <div>
        <label htmlFor="password" className="block text-xs font-medium text-slate-700">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={pending}
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm disabled:opacity-60"
        />
      </div>

      {error ? (
        <p role="alert" className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-700 disabled:opacity-60"
      >
        {pending ? 'Signing in…' : 'Sign in'}
      </button>
    </form>
  );
}
