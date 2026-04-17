import { NextResponse } from 'next/server';
import { searchSchema } from '@/lib/schemas/search';
import { GeocodeError, geocodeZip } from '@/lib/services/geocode';
import { findJewelryStores } from '@/lib/services/business-search';
import { normalizeStores } from '@/lib/utils/normalize';
import { analyzeWebsite } from '@/lib/services/website-analysis';
import { scoreStore } from '@/lib/services/scoring';
import type { SearchResponse, StoreResult } from '@/types/store';

const DEFAULT_RADIUS_MILES = 15;
const WEBSITE_ANALYSIS_LIMIT = 12;
const WEBSITE_ANALYSIS_CONCURRENCY = 3;

function stableSortStores(stores: StoreResult[]): StoreResult[] {
  return stores.sort((a, b) => {
    if (b.fitScore !== a.fitScore) return b.fitScore - a.fitScore;
    const aDistance = a.distanceMiles ?? Number.POSITIVE_INFINITY;
    const bDistance = b.distanceMiles ?? Number.POSITIVE_INFINITY;
    if (aDistance !== bDistance) return aDistance - bDistance;
    return a.name.localeCompare(b.name);
  });
}

async function analyzeWithLimit(stores: ReturnType<typeof normalizeStores>): Promise<StoreResult[]> {
  const distanceSorted = [...stores].sort((a, b) => {
    const aDistance = a.distanceMiles ?? Number.POSITIVE_INFINITY;
    const bDistance = b.distanceMiles ?? Number.POSITIVE_INFINITY;
    return aDistance - bDistance;
  });

  const targets = distanceSorted.slice(0, WEBSITE_ANALYSIS_LIMIT);
  const untouched = distanceSorted.slice(WEBSITE_ANALYSIS_LIMIT);

  const analyzed: StoreResult[] = [];

  for (let i = 0; i < targets.length; i += WEBSITE_ANALYSIS_CONCURRENCY) {
    const batch = targets.slice(i, i + WEBSITE_ANALYSIS_CONCURRENCY);

    const batchResults = await Promise.all(
      batch.map(async (store): Promise<StoreResult> => {
        const websiteAnalysis = await analyzeWebsite(store.website);
        const score = scoreStore(store, websiteAnalysis);

        return {
          ...store,
          fitScore: score.fitScore,
          fitRationale: score.fitRationale,
          fitConfidence: score.fitConfidence,
          notes: [store.notes, score.notes].filter(Boolean).join(' ').trim() || null
        };
      })
    );

    analyzed.push(...batchResults);
  }

  const notAnalyzed = untouched.map((store): StoreResult => {
    const score = scoreStore(store, {
      signals: [],
      notes: ['Website analysis skipped to keep search fast.']
    });

    return {
      ...store,
      fitScore: score.fitScore,
      fitRationale: score.fitRationale,
      fitConfidence: score.fitConfidence,
      notes: [store.notes, score.notes].filter(Boolean).join(' ').trim() || null
    };
  });

  return [...analyzed, ...notAnalyzed];
}

export async function POST(request: Request) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: 'Please send a valid JSON request body.' }, { status: 400 });
  }

  const parsed = searchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: parsed.error.issues[0]?.message ?? 'Please enter a valid ZIP code.' }, { status: 400 });
  }

  try {
    const { zip } = parsed.data;
    const location = await geocodeZip(zip);

    const rawStores = await findJewelryStores({
      latitude: location.latitude,
      longitude: location.longitude,
      radiusMiles: DEFAULT_RADIUS_MILES
    });

    if (rawStores.length === 0) {
      const emptyResponse: SearchResponse = {
        zip,
        radiusMiles: DEFAULT_RADIUS_MILES,
        partialData: false,
        stores: [],
        message: 'No jewelry stores were found near this ZIP code.',
        warnings: ['Try a nearby ZIP with denser retail areas for broader results.']
      };

      return NextResponse.json(emptyResponse);
    }

    const deduped = normalizeStores(rawStores);
    const warnings: string[] = [];

    const enriched = await analyzeWithLimit(deduped);

    const storesWithoutWebsite = enriched.filter((store) => !store.website).length;
    const storesWithoutAddress = enriched.filter((store) => !store.address).length;

    if (deduped.length > WEBSITE_ANALYSIS_LIMIT) {
      warnings.push(
        `Website analysis was applied to the closest ${WEBSITE_ANALYSIS_LIMIT} stores for faster response time.`
      );
    }

    if (storesWithoutWebsite > 0) {
      warnings.push(`${storesWithoutWebsite} store(s) are missing a website, so scoring confidence may be lower.`);
    }

    if (storesWithoutAddress > 0) {
      warnings.push(`${storesWithoutAddress} store(s) are missing a full address.`);
    }

    const response: SearchResponse = {
      zip,
      radiusMiles: DEFAULT_RADIUS_MILES,
      partialData: warnings.length > 0,
      stores: stableSortStores(enriched),
      warnings: warnings.length > 0 ? warnings : undefined
    };

    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof GeocodeError) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }

    if (error instanceof Error) {
      return NextResponse.json({ message: error.message }, { status: 503 });
    }

    return NextResponse.json(
      { message: 'Unexpected error while searching stores. Please try again.' },
      { status: 500 }
    );
  }
}
