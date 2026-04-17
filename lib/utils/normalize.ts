import type { RawStore } from '@/lib/services/business-search';

function normalizePhone(phone: string | null): string | null {
  if (!phone) return null;

  const extensionMatch = phone.match(/(?:ext\.?|x)\s*(\d{1,6})$/i);
  const ext = extensionMatch?.[1];
  const digits = phone.replace(/\D/g, '');

  if (digits.length === 11 && digits.startsWith('1')) {
    const normalized = digits.slice(1);
    return formatTenDigitPhone(normalized, ext);
  }

  if (digits.length === 10) {
    return formatTenDigitPhone(digits, ext);
  }

  return phone.trim();
}

function formatTenDigitPhone(digits: string, ext?: string): string {
  const base = `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  return ext ? `${base} x${ext}` : base;
}

function normalizeWebsite(website: string | null): string | null {
  if (!website) return null;

  const candidate = website.trim();
  const withProtocol = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;

  try {
    const url = new URL(withProtocol);
    url.hash = '';
    url.search = '';

    if (url.hostname.startsWith('www.')) {
      url.hostname = url.hostname.replace(/^www\./, '');
    }

    const normalizedPath = url.pathname.replace(/\/$/, '');
    url.pathname = normalizedPath || '/';

    return url.toString().replace(/\/$/, '');
  } catch {
    return null;
  }
}

function dedupeKey(store: RawStore): string {
  const name = store.name.toLowerCase().replace(/\s+/g, ' ').trim();
  const address = (store.address ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
  const phoneDigits = (store.phone ?? '').replace(/\D/g, '');
  const website = (store.website ?? '').toLowerCase().trim();

  if (website) return `${name}|${website}`;
  if (phoneDigits) return `${name}|${phoneDigits}`;
  return `${name}|${address}`;
}

export function normalizeStores(stores: RawStore[]): RawStore[] {
  const seen = new Set<string>();
  const deduped: RawStore[] = [];

  for (const store of stores) {
    const normalized: RawStore = {
      ...store,
      phone: normalizePhone(store.phone),
      website: normalizeWebsite(store.website)
    };

    const key = dedupeKey(normalized);
    if (seen.has(key)) continue;

    seen.add(key);
    deduped.push(normalized);
  }

  return deduped;
}
