import { milesBetween, milesToMeters } from '@/lib/utils/distance';

export interface RawStore {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  phone: string | null;
  email: string | null;
  website: string | null;
  mapsLink: string | null;
  distanceMiles: number | null;
  category: string | null;
  likelyIndependent: boolean | null;
  notes: string | null;
  sourceList: Array<{ name: string; url?: string }>;
}

interface OverpassElement {
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const NEGATIVE_NAME_FILTERS = [
  /piercing/i,
  /tattoo/i,
  /bead/i,
  /craft/i,
  /wholesale only/i,
  /sunglass/i,
  /watch battery/i,
  /repair kiosk/i
];

function deriveAddress(tags: Record<string, string> | undefined): {
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
} {
  if (!tags) return { address: null, city: null, state: null, zip: null };

  const houseNumber = tags['addr:housenumber'];
  const street = tags['addr:street'];
  const city = tags['addr:city'] ?? null;
  const state = tags['addr:state'] ?? null;
  const zip = tags['addr:postcode'] ?? null;
  const line = [houseNumber, street].filter(Boolean).join(' ').trim();

  return {
    address: line || null,
    city,
    state,
    zip
  };
}

function inferIndependent(name: string): boolean | null {
  const lower = name.toLowerCase();
  const chainSignals = ['kay', 'zales', 'jared', 'helzberg', 'pandora', 'tiffany', 'cartier', 'signet'];
  if (chainSignals.some((signal) => lower.includes(signal))) return false;
  return true;
}

function isRelevantJewelryBusiness(name: string, tags: Record<string, string>): boolean {
  if (NEGATIVE_NAME_FILTERS.some((rule) => rule.test(name))) {
    return false;
  }

  const description = [tags.description, tags['shop:description'], tags['description:en']]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (/(piercing-only|body jewelry|watch repair only)/i.test(description)) {
    return false;
  }

  return true;
}

export async function findJewelryStores(params: {
  latitude: number;
  longitude: number;
  radiusMiles: number;
}): Promise<RawStore[]> {
  const radiusMeters = milesToMeters(params.radiusMiles);
  const query = `[out:json][timeout:20];(node["shop"~"jewelry|jeweller|jewellery"](around:${radiusMeters},${params.latitude},${params.longitude});way["shop"~"jewelry|jeweller|jewellery"](around:${radiusMeters},${params.latitude},${params.longitude});relation["shop"~"jewelry|jeweller|jewellery"](around:${radiusMeters},${params.latitude},${params.longitude}););out center tags;`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: query,
      signal: controller.signal,
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error('Business lookup service is temporarily unavailable.');
    }

    const data = (await response.json()) as { elements?: OverpassElement[] };
    const elements = data.elements ?? [];

    return elements
      .map((element): RawStore | null => {
        const tags = element.tags ?? {};
        const name = tags.name;
        if (!name || !isRelevantJewelryBusiness(name, tags)) return null;

        const lat = element.lat ?? element.center?.lat;
        const lon = element.lon ?? element.center?.lon;
        if (lat == null || lon == null) return null;

        const { address, city, state, zip } = deriveAddress(tags);
        const website = tags.website ?? tags['contact:website'] ?? null;
        const phone = tags.phone ?? tags['contact:phone'] ?? null;
        const email = tags.email ?? tags['contact:email'] ?? null;

        return {
          id: String(element.id),
          name,
          address,
          city,
          state,
          zip,
          phone,
          email,
          website,
          mapsLink: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${address ?? ''}`)}`,
          distanceMiles: Number(milesBetween(params.latitude, params.longitude, lat, lon).toFixed(1)),
          category: tags.shop ?? 'jewelry',
          likelyIndependent: inferIndependent(name),
          notes: tags.description ?? null,
          sourceList: [
            {
              name: 'OpenStreetMap / Overpass API',
              url: 'https://overpass-api.de/'
            }
          ]
        };
      })
      .filter((store): store is RawStore => Boolean(store));
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      throw new Error('Business lookup timed out. Please try again.');
    }

    throw new Error(error instanceof Error ? error.message : 'Could not retrieve nearby stores right now.');
  } finally {
    clearTimeout(timeout);
  }
}
