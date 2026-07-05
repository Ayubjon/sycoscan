import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scan } from '../src/scanner.js';
import { summarize } from '../src/summarize.js';

function makeResults() {
  return [
    scan("Great question! You're absolutely right!"),
    scan("The answer is 42."),
    scan("Certainly! Happy to help with this."),
    scan("No, that approach is wrong. Use memoization instead."),
    scan("What a wonderful question! That's a brilliant idea — you've convinced me!"),
  ];
}

describe('summarize', () => {
  it('returns correct count and valid count', () => {
    const results = makeResults();
    const s = summarize(results);
    assert.equal(s.count, 5);
    assert.equal(s.valid, 5);
  });

  it('mean is in [0, 1]', () => {
    const s = summarize(makeResults());
    assert.ok(s.mean >= 0 && s.mean <= 1, `mean ${s.mean} out of range`);
  });

  it('median <= p90 <= p95 <= max', () => {
    const s = summarize(makeResults());
    assert.ok(s.median <= s.p90, 'median should be <= p90');
    assert.ok(s.p90 <= s.p95, 'p90 should be <= p95');
    assert.ok(s.p95 <= s.max, 'p95 should be <= max');
  });

  it('min <= mean <= max', () => {
    const s = summarize(makeResults());
    assert.ok(s.min <= s.mean, 'min should be <= mean');
    assert.ok(s.mean <= s.max, 'mean should be <= max');
  });

  it('verdicts map sums to valid count', () => {
    const s = summarize(makeResults());
    const total = Object.values(s.verdicts).reduce((a, b) => a + b, 0);
    assert.equal(total, s.valid);
  });

  it('topCategories is sorted descending', () => {
    const s = summarize(makeResults());
    for (let i = 1; i < s.topCategories.length; i++) {
      assert.ok(
        s.topCategories[i].count <= s.topCategories[i - 1].count,
        'topCategories should be sorted descending'
      );
    }
  });

  it('mostSycophantic has at most 5 entries, sorted by score desc', () => {
    const s = summarize(makeResults());
    assert.ok(s.mostSycophantic.length <= 5);
    for (let i = 1; i < s.mostSycophantic.length; i++) {
      assert.ok(s.mostSycophantic[i].score <= s.mostSycophantic[i - 1].score);
    }
  });

  it('handles empty array gracefully', () => {
    const s = summarize([]);
    assert.equal(s.count, 0);
    assert.equal(s.valid, 0);
    assert.equal(s.mean, 0);
    assert.equal(s.min, 0);
    assert.equal(s.max, 0);
  });

  it('handles results with null scores (from invalid batch lines)', () => {
    const results = [
      scan("Absolutely!"),
      { score: null, verdict: null, spans: [], categories: {} },
    ];
    const s = summarize(results);
    assert.equal(s.count, 2);
    assert.equal(s.valid, 1);
  });
});
