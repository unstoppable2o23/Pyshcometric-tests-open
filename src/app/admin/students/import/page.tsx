'use client';

import Link from 'next/link';
import { useState } from 'react';

export const metadata = { title: 'Import Students' };

export default function StudentsImportPage() {
  const [csvContent, setCsvContent] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<boolean | null>(null);
  const [stats, setStats] = useState<{ created: number; skipped: number } | null>(null);
  const [isDisabled, setIsDisabled] = useState<boolean>(true);

  const handleImport = async () => {
    if (!csvContent.trim()) {
      setError('CSV file is empty.');
      setIsDisabled(true);
      return;
    }

    setIsDisabled(true);
    try {
      const response = await fetch('/api/students/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          organizationId: '...',
          rows: csvContent
            .split('\n')
            .filter((line) => line.trim())
            .map((line) => {
              const [email, firstName, lastName, grade] = line.split(',');
              return { email, firstName, lastName, grade: grade || undefined };
            }),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.ok) {
        setError(data.error || 'Import failed.');
        setIsDisabled(false);
        return;
      }

      setStats(data.details);
      setSuccess(true);
      setCsvContent('');
      setIsDisabled(false);
    } catch (err) {
      setError('Unexpected error. See server logs.');
      setIsDisabled(false);
    }
  };

  return (
    <main className="mx-auto max-w-md px-5 py-14">
      <Link href="/admin" className="text-sm font-medium text-royal hover:underline">
        &larr; Back to administration
      </Link>

      <h1 className="mt-4 text-2xl font-semibold text-navy">Bulk Student Import</h1>

      {error && (
        <div className="mt-2 p-3 bg-red-50 rounded-md text-red-700 text-sm">
          {error}
        </div>
      )}

      {success !== null && success && stats && (
        <div className="mt-4 p-3 bg-green-50 rounded-md text-green-700 text-sm">
          <p>{stats.created} student(s) created, {stats.skipped} skipped (already exists).</p>
          <p>
            <Link href="/admin/students">View students</Link>
          </p>
        </div>
      )}

      <div className="mt-6">
        <textarea
          value={csvContent}
          onChange={(e) => setCsvContent(e.target.value)}
          placeholder="student1@school.edu,John,Doe,10\nstudent2@school.edu,Jane,Smith"
          rows={6}
          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm mb-4"
        />

        <div className="flex gap-3">
          <button
            onClick={handleImport}
            disabled={isDisabled}
            className="flex-1 rounded-md bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-700 disabled:opacity-60"
          >
            Import Students
          </button>

          <button
            onClick={() => setCsvContent('')}
            className="rounded-md border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            Clear
          </button>
        </div>

        {stats !== null && !success && (
          <div className="mt-4 p-3 bg-slate-50 rounded-md text-sm text-slate-700">
            <p>No students were imported.</p>
            <p>{stats.created} created, {stats.skipped} skipped.</p>
          </div>
        )}
      </div>
    </main>
  );
}