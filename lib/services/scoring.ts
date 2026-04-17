import type { RawStore } from '@/lib/services/business-search';
import type { WebsiteAnalysisResult } from '@/lib/services/website-analysis';

export interface ScoreResult {
  fitScore: number;
  fitRationale: string;
  fitConfidence: 'High' | 'Medium' | 'Low';
  notes: string | null;
}

interface EvidenceItem {
  label: string;
  impact: number;
}

const POSITIVE_NAME_RULES: Array<{ pattern: RegExp; impact: number; label: string }> = [
  { pattern: /bridal|engagement/i, impact: 14, label: 'Bridal/engagement positioning' },
  { pattern: /diamond/i, impact: 10, label: 'Diamond-focused branding' },
  { pattern: /fine jewel|jewelers?|jewellery/i, impact: 6, label: 'Jewelry-specialized identity' },
  { pattern: /custom/i, impact: 6, label: 'Custom offering signal' }
];

const NEGATIVE_NAME_RULES: Array<{ pattern: RegExp; impact: number; label: string }> = [
  { pattern: /pawn|cash for gold/i, impact: -24, label: 'Pawn / cash-for-gold signal' },
  { pattern: /repair only|watch repair/i, impact: -14, label: 'Repair-first positioning' }
];

function deriveConfidence(evidenceCount: number, hasWebsite: boolean, hasAddress: boolean): 'High' | 'Medium' | 'Low' {
  if (evidenceCount >= 4 && hasWebsite && hasAddress) return 'High';
  if (evidenceCount >= 2 && (hasWebsite || hasAddress)) return 'Medium';
  return 'Low';
}

export function scoreStore(store: RawStore, analysis: WebsiteAnalysisResult): ScoreResult {
  let score = 45;
  const evidence: EvidenceItem[] = [];
  const lowerName = store.name.toLowerCase();

  for (const rule of POSITIVE_NAME_RULES) {
    if (rule.pattern.test(lowerName)) {
      score += rule.impact;
      evidence.push({ label: rule.label, impact: rule.impact });
    }
  }

  for (const rule of NEGATIVE_NAME_RULES) {
    if (rule.pattern.test(lowerName)) {
      score += rule.impact;
      evidence.push({ label: rule.label, impact: rule.impact });
    }
  }

  if (store.likelyIndependent === true) {
    score += 7;
    evidence.push({ label: 'Likely independent jeweler', impact: 7 });
  }

  if (store.likelyIndependent === false) {
    score -= 6;
    evidence.push({ label: 'Likely chain retailer', impact: -6 });
  }

  for (const signal of analysis.signals) {
    score += signal.weight;
    evidence.push({ label: signal.signal, impact: signal.weight });
  }

  if (!store.website) {
    score -= 5;
    evidence.push({ label: 'No website found', impact: -5 });
  }

  if (!store.address) {
    score -= 3;
    evidence.push({ label: 'Address details incomplete', impact: -3 });
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  const strongestSignals = evidence
    .slice()
    .sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
    .slice(0, 3)
    .map((item) => item.label);

  const fitRationale =
    strongestSignals.length > 0
      ? strongestSignals.join(' • ')
      : 'Limited public data; recommend quick manual review before outreach.';

  const fitConfidence = deriveConfidence(evidence.length, Boolean(store.website), Boolean(store.address));

  return {
    fitScore: score,
    fitRationale,
    fitConfidence,
    notes: analysis.notes.join(' ').trim() || null
  };
}
