export interface StoreSource {
  name: string;
  url?: string;
}

export interface StoreResult {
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
  fitScore: number;
  fitRationale: string;
  fitConfidence: 'High' | 'Medium' | 'Low';
  notes: string | null;
  sourceList: StoreSource[];
}

export interface SearchResponse {
  zip: string;
  radiusMiles: number;
  partialData: boolean;
  stores: StoreResult[];
  message?: string;
  warnings?: string[];
}
