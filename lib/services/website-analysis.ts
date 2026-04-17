interface WebsiteSignal {
  signal: string;
  weight: number;
}

export interface WebsiteAnalysisResult {
  signals: WebsiteSignal[];
  notes: string[];
}

const POSITIVE_SIGNALS: Array<{ pattern: RegExp; signal: string; weight: number }> = [
  { pattern: /lab[-\s]?grown|man[-\s]?made diamonds?|lgd/i, signal: 'Explicit lab-grown mention', weight: 30 },
  { pattern: /bridal|engagement rings?/i, signal: 'Bridal or engagement focus', weight: 14 },
  { pattern: /custom (jewelry|design|bridal)|bespoke/i, signal: 'Custom jewelry offering', weight: 10 },
  { pattern: /fine jewelry|luxury jewelry/i, signal: 'Fine jewelry positioning', weight: 8 },
  { pattern: /diamonds?/i, signal: 'Diamond category focus', weight: 8 }
];

const NEGATIVE_SIGNALS: Array<{ pattern: RegExp; signal: string; weight: number }> = [
  { pattern: /pawn|cash for gold/i, signal: 'Pawn or cash-for-gold focus', weight: -26 },
  { pattern: /watch repair only|battery replacement/i, signal: 'Watch-service dominant focus', weight: -12 },
  { pattern: /repair only|jewelry repair only/i, signal: 'Repair-only positioning', weight: -16 }
];

export async function analyzeWebsite(url: string | null): Promise<WebsiteAnalysisResult> {
  if (!url) return { signals: [], notes: ['No website available for content review.'] };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'IndependentStoreFinder/1.1 (+prospecting-use)'
      },
      redirect: 'follow',
      cache: 'no-store'
    });

    if (!response.ok) {
      return { signals: [], notes: ['Website unreachable during analysis.'] };
    }

    const contentType = response.headers.get('content-type') ?? '';
    if (!contentType.includes('text/html')) {
      return { signals: [], notes: ['Website format not analyzable.'] };
    }

    const html = (await response.text()).slice(0, 25000);
    const signals: WebsiteSignal[] = [];

    for (const rule of POSITIVE_SIGNALS) {
      if (rule.pattern.test(html)) {
        signals.push({ signal: rule.signal, weight: rule.weight });
      }
    }

    for (const rule of NEGATIVE_SIGNALS) {
      if (rule.pattern.test(html)) {
        signals.push({ signal: rule.signal, weight: rule.weight });
      }
    }

    return {
      signals,
      notes: signals.length > 0 ? ['Website content contributed to fit score.'] : ['No strong website signals were detected.']
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      return { signals: [], notes: ['Website analysis timed out.'] };
    }

    return { signals: [], notes: ['Website analysis unavailable.'] };
  } finally {
    clearTimeout(timeout);
  }
}
