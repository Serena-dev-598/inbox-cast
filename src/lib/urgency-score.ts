/** Coerce AI/user scores to 0–1 (handles 0–100 and other out-of-range values). */
export function normalizeUrgencyScore(score: number): number {
  if (!Number.isFinite(score) || score <= 0) return 0;
  if (score > 1) {
    if (score <= 100) return Math.min(1, score / 100);
    return 1;
  }
  return score;
}

export function formatUrgencyPercent(score: number): number {
  return Math.round(normalizeUrgencyScore(score) * 100);
}
