// Sem dependência de banco: usado também no navegador.
export type SteamRatingKey =
  | 'overwhelmingly_positive'
  | 'very_positive'
  | 'positive'
  | 'mostly_positive'
  | 'mixed'
  | 'mostly_negative'
  | 'negative'
  | 'very_negative'
  | 'overwhelmingly_negative';

/** Mesma escala de rótulos que a Steam mostra, calculada a partir dos números. */
export function steamRatingKey(positive: number, total: number): SteamRatingKey | null {
  if (total < 10) return null;
  const pct = (positive / total) * 100;
  if (pct >= 95 && total >= 500) return 'overwhelmingly_positive';
  if (pct >= 80 && total >= 50) return 'very_positive';
  if (pct >= 80) return 'positive';
  if (pct >= 70) return 'mostly_positive';
  if (pct >= 40) return 'mixed';
  if (pct >= 20) return 'mostly_negative';
  if (total >= 500) return 'overwhelmingly_negative';
  if (total >= 50) return 'very_negative';
  return 'negative';
}
