import type { StoreResult } from '@/types/store';

function scoreTone(score: number): string {
  if (score >= 80) return 'bg-emerald-100 text-emerald-800';
  if (score >= 60) return 'bg-blue-100 text-blue-800';
  if (score >= 40) return 'bg-amber-100 text-amber-800';
  return 'bg-rose-100 text-rose-800';
}

function confidenceTone(confidence: StoreResult['fitConfidence']): string {
  if (confidence === 'High') return 'bg-emerald-50 text-emerald-700';
  if (confidence === 'Medium') return 'bg-amber-50 text-amber-700';
  return 'bg-slate-100 text-slate-700';
}

export function StoreCard({ store }: { store: StoreResult }) {
  const fullAddress = [store.address, store.city, store.state, store.zip].filter(Boolean).join(', ');

  return (
    <article className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold leading-tight text-slate-900">{store.name}</h3>
          <p className="mt-1 text-sm text-slate-600">
            {store.distanceMiles != null ? `${store.distanceMiles} miles away` : 'Distance not available'}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${scoreTone(store.fitScore)}`}>
            Fit {store.fitScore}/100
          </span>
          <span className={`rounded-full px-2 py-1 text-xs ${confidenceTone(store.fitConfidence)}`}>
            Confidence: {store.fitConfidence}
          </span>
        </div>
      </div>

      <div className="space-y-2 text-sm">
        <p>
          <span className="font-medium text-slate-700">Address:</span>{' '}
          {store.mapsLink && fullAddress ? (
            <a href={store.mapsLink} target="_blank" rel="noreferrer" className="text-brand-700 underline">
              {fullAddress}
            </a>
          ) : (
            <span className="text-slate-600">Not available</span>
          )}
        </p>
        <p>
          <span className="font-medium text-slate-700">Phone:</span>{' '}
          {store.phone ? (
            <a href={`tel:${store.phone}`} className="text-brand-700 underline">
              {store.phone}
            </a>
          ) : (
            <span className="text-slate-600">Not available</span>
          )}
        </p>
        <p>
          <span className="font-medium text-slate-700">Email:</span>{' '}
          {store.email ? (
            <a href={`mailto:${store.email}`} className="text-brand-700 underline break-all">
              {store.email}
            </a>
          ) : (
            <span className="text-slate-600">Not available</span>
          )}
        </p>
        <p>
          <span className="font-medium text-slate-700">Website:</span>{' '}
          {store.website ? (
            <a href={store.website} target="_blank" rel="noreferrer" className="break-all text-brand-700 underline">
              {store.website}
            </a>
          ) : (
            <span className="text-slate-600">Not available</span>
          )}
        </p>
      </div>

      <div className="mt-3 rounded-md bg-slate-50 p-3 text-sm">
        <p className="font-medium text-slate-800">Fit reason</p>
        <p className="text-slate-700">{store.fitRationale}</p>
        {store.notes ? <p className="mt-2 text-slate-600">Notes: {store.notes}</p> : null}
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        {store.category ? <span className="rounded-full bg-slate-100 px-2 py-1">Category: {store.category}</span> : null}
        {store.likelyIndependent != null ? (
          <span className="rounded-full bg-slate-100 px-2 py-1">
            {store.likelyIndependent ? 'Likely independent' : 'Likely chain'}
          </span>
        ) : null}
      </div>
    </article>
  );
}
