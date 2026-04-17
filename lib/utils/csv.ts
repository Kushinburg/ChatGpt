import type { SearchResponse, StoreResult } from '@/types/store';

const CSV_HEADERS = [
  'Search ZIP',
  'Radius Miles',
  'Store Name',
  'Address',
  'City',
  'State',
  'ZIP',
  'Phone',
  'Email',
  'Website',
  'Maps Link',
  'Distance Miles',
  'Category',
  'Likely Independent',
  'Fit Score',
  'Fit Confidence',
  'Fit Rationale',
  'Notes',
  'Sources'
] as const;

function printable(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined || value === '') return 'Not available';
  return String(value);
}

function escapeCsv(value: string | number | boolean | null | undefined): string {
  const text = printable(value);
  const escaped = text.replace(/"/g, '""');
  return `"${escaped}"`;
}

function likelyIndependentText(value: StoreResult['likelyIndependent']): string {
  if (value === true) return 'Likely independent';
  if (value === false) return 'Likely chain';
  return 'Not available';
}

function sourceText(store: StoreResult): string {
  if (!store.sourceList?.length) return 'Not available';
  return store.sourceList
    .map((source) => (source.url ? `${source.name} (${source.url})` : source.name))
    .join(' | ');
}

function toCsvRow(store: StoreResult, result: SearchResponse): string {
  return [
    result.zip,
    result.radiusMiles,
    store.name,
    store.address,
    store.city,
    store.state,
    store.zip,
    store.phone,
    store.email,
    store.website,
    store.mapsLink,
    store.distanceMiles,
    store.category,
    likelyIndependentText(store.likelyIndependent),
    store.fitScore,
    store.fitConfidence,
    store.fitRationale,
    store.notes,
    sourceText(store)
  ]
    .map((value) => escapeCsv(value))
    .join(',');
}

export function buildSearchResultsCsv(result: SearchResponse): string {
  const headerRow = CSV_HEADERS.map((value) => escapeCsv(value)).join(',');
  const dataRows = result.stores.map((store) => toCsvRow(store, result));
  return [headerRow, ...dataRows].join('\n');
}

export function csvFileName(zip: string, date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `independent-store-finder-${zip}-${yyyy}-${mm}-${dd}.csv`;
}

export function downloadCsv(csvContent: string, fileName: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = fileName;
  link.style.display = 'none';

  document.body.appendChild(link);
  link.click();

  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
