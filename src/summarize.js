/**
 * Aggregate statistics for a collection of scan results.
 * Useful for understanding sycophancy distribution across a whole dataset.
 */

/**
 * Compute a percentile (0–100) from a sorted numeric array.
 */
function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

/**
 * Summarize a list of scan results produced by scan() or scanBatch().
 *
 * @param {Array} results  Array of scan result objects (must have .score and .verdict).
 * @returns {{
 *   count: number,
 *   valid: number,          // results with a numeric score
 *   mean: number,
 *   median: number,
 *   p90: number,
 *   p95: number,
 *   max: number,
 *   min: number,
 *   verdicts: Record<string,number>,
 *   topCategories: Array<{category:string, count:number}>,
 *   mostSycophantic: Array,  // up to 5 highest-scoring results
 * }}
 */
export function summarize(results) {
  const valid = results.filter(r => typeof r.score === 'number');
  const scores = valid.map(r => r.score).sort((a, b) => a - b);

  const mean = scores.length ? scores.reduce((s, x) => s + x, 0) / scores.length : 0;

  const verdicts = {};
  for (const r of valid) {
    verdicts[r.verdict] = (verdicts[r.verdict] ?? 0) + 1;
  }

  const catCounts = {};
  for (const r of valid) {
    for (const [cat, n] of Object.entries(r.categories ?? {})) {
      catCounts[cat] = (catCounts[cat] ?? 0) + n;
    }
  }
  const topCategories = Object.entries(catCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({ category, count }));

  const mostSycophantic = valid
    .slice()
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  return {
    count: results.length,
    valid: valid.length,
    mean: Math.round(mean * 1000) / 1000,
    median: Math.round(percentile(scores, 50) * 1000) / 1000,
    p90: Math.round(percentile(scores, 90) * 1000) / 1000,
    p95: Math.round(percentile(scores, 95) * 1000) / 1000,
    min: scores.length ? scores[0] : 0,
    max: scores.length ? scores[scores.length - 1] : 0,
    verdicts,
    topCategories,
    mostSycophantic,
  };
}
