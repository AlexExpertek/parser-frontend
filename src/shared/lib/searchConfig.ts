import type { SearchConfig, WeightedPhrase } from '@/shared/api/types';

const cleanTerms = (terms: string[] | undefined): string[] => {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of terms ?? []) {
    const value = String(raw ?? '').trim();
    if (!value) continue;
    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
};

const cleanPhrases = (phrases: WeightedPhrase[] | undefined): WeightedPhrase[] => {
  const seen = new Set<string>();
  const result: WeightedPhrase[] = [];
  for (const phrase of phrases ?? []) {
    const term = String(phrase.term ?? '').trim();
    if (!term) continue;
    const key = term.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const weight = Number(phrase.weight);
    result.push({
      term,
      weight: Number.isFinite(weight) && weight > 0 ? weight : 1,
    });
  }
  return result;
};

const cleanWeight = (value: unknown, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

export const emptySearchConfig = (): SearchConfig => {
  return {
    terms: [],
    stop_words: [],
    priority_phrases: [],
    material_terms: [],
    product_terms: [],
    material_product_weight: 4,
    boost_terms: [],
    boost_weight: 1,
  };
};

export const normalizeSearchConfig = (config: SearchConfig): SearchConfig => {
  return {
    terms: cleanTerms(config.terms),
    stop_words: cleanTerms(config.stop_words),
    priority_phrases: cleanPhrases(config.priority_phrases),
    material_terms: cleanTerms(config.material_terms),
    product_terms: cleanTerms(config.product_terms),
    material_product_weight: cleanWeight(config.material_product_weight, 4),
    boost_terms: cleanTerms(config.boost_terms),
    boost_weight: cleanWeight(config.boost_weight, 1),
  };
};

export const cloneSearchConfig = (config: SearchConfig): SearchConfig => {
  return {
    terms: [...(config.terms ?? [])],
    stop_words: [...(config.stop_words ?? [])],
    priority_phrases: (config.priority_phrases ?? []).map((phrase) => ({ ...phrase })),
    material_terms: [...(config.material_terms ?? [])],
    product_terms: [...(config.product_terms ?? [])],
    material_product_weight: config.material_product_weight,
    boost_terms: [...(config.boost_terms ?? [])],
    boost_weight: config.boost_weight,
  };
};

export const hasSearchRules = (config: SearchConfig): boolean => {
  const normalized = normalizeSearchConfig(config);
  const hasPhrases = normalized.priority_phrases.length > 0;
  const hasCombo = normalized.material_terms.length > 0 && normalized.product_terms.length > 0;
  const hasLegacy = (normalized.terms ?? []).length > 0;
  return hasPhrases || hasCombo || hasLegacy;
};
