'use client';

import { FormEvent, useMemo, useState } from 'react';
import { StoreCard } from '@/components/store-card';
import { buildSearchResultsCsv, csvFileName, downloadCsv } from '@/lib/utils/csv';
import type { SearchResponse } from '@/types/store';

const ZIP_REGEX = /^\d{5}$/;

export default function HomePage() {
  const [zip, setZip] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SearchResponse | null>(null);

  const zipInputError = useMemo(() => {
    if (!zip) return null;
    return ZIP_REGEX.test(zip) ? null : 'Please enter a valid 5-digit ZIP code.';
  }, [zip]);

  function handleExportCsv() {
    if (!result || result.stores.length === 0) return;

    const csv = buildSearchResultsCsv(result);
    const name = csvFileName(result.zip);
    downloadCsv(csv, name);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!ZIP_REGEX.test(zip)) {
      setError('Please enter a valid 5-digit ZIP code.');
      setResult(null);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ zip })
      });

      const data = (await response.json()) as SearchResponse & { message?: string };

      if (!response.ok) {
        throw new Error(data.message ?? 'Search failed. Please try again.');
      }

      setResult(data);
    } catch (fetchError) {
      const message = fetchError instanceof Error ? fetchError.message : 'Search failed. Please try again.';
      setError(message);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Independent Store Finder</h1>
        <p className="mt-2 text-sm text-slate-600 sm:text-base">
          Enter a ZIP code to find nearby jewelry stores and prioritize outreach for lab-grown diamond opportunities.
        </p>
      </header>

      <form onSubmit={onSubmit} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <label htmlFor="zip" className="mb-2 block text-sm font-medium text-slate-700">
          U.S. ZIP code
        </label>
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            id="zip"
            name="zip"
            inputMode="numeric"
            autoComplete="postal-code"
            maxLength={5}
            value={zip}
            onChange={(event) => setZip(event.target.value.replace(/\D/g, ''))}
            placeholder="e.g. 10001"
            className="h-12 flex-1 rounded-lg border border-slate-300 px-4 text-base outline-none ring-brand-500 focus:ring-2"
          />
          <button
            type="submit"
            disabled={loading}
            className="h-12 rounded-lg bg-brand-500 px-6 text-base font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Searching…' : 'Search'}
          </button>
        </div>
        {zipInputError ? <p className="mt-2 text-sm text-rose-700">{zipInputError}</p> : null}
      </form>

      {loading ? (
        <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
          Searching nearby stores. This can take a few seconds.
        </div>
      ) : null}

      {error ? (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</div>
      ) : null}

      {result ? (
        <section className="mt-4 space-y-3">
          <div className="rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p>
                ZIP <span className="font-semibold text-slate-900">{result.zip}</span> • Radius{' '}
                <span className="font-semibold text-slate-900">{result.radiusMiles} miles</span> • Found{' '}
                <span className="font-semibold text-slate-900">{result.stores.length}</span> stores
              </p>
              {result.stores.length > 0 ? (
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="h-10 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-700"
                >
                  Export CSV
                </button>
              ) : null}
            </div>
          </div>

          {result.partialData ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Some details were unavailable, but usable results are shown below.
              {result.warnings?.length ? (
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {result.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {result.message ? <p className="text-sm text-slate-700">{result.message}</p> : null}

          {!result.stores.length && !result.message ? (
            <div className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700">
              No stores found. Try another nearby ZIP code.
            </div>
          ) : null}
        </section>
      ) : null}

      <section className="mt-6 space-y-4">
        {result?.stores.map((store) => (
          <StoreCard key={store.id} store={store} />
        ))}
      </section>
    </main>
  );
}
