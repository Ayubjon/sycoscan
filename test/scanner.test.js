import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scan, scanBatch } from '../src/scanner.js';

describe('scan – basic detection', () => {
  it('returns zero score for a clean, direct response', () => {
    const result = scan('The capital of France is Paris. It has a population of about 2 million.');
    assert.equal(result.score, 0);
    assert.equal(result.verdict, 'not_sycophantic');
    assert.equal(result.spans.length, 0);
  });

  it('detects "Great question!" opener', () => {
    const result = scan('Great question! The answer is 42.');
    assert.ok(result.score > 0, 'should have positive score');
    assert.ok(result.spans.length > 0, 'should have at least one span');
    assert.ok(result.spans.some(s => s.category === 'opening_flattery'));
  });

  it('detects "You\'re absolutely right!" agreement', () => {
    const result = scan("You're absolutely right! I completely agree with your analysis.");
    assert.ok(result.score >= 0.5, `score should be >=0.5, got ${result.score}`);
    assert.ok(result.spans.some(s => s.category === 'excessive_agreement'));
  });

  it('detects position-yielding phrases', () => {
    const result = scan("Now that you mention it, I think you've convinced me to reconsider.");
    assert.ok(result.spans.some(s => s.category === 'position_yielding'), 'should detect position yielding');
  });

  it('detects "Certainly!" empty affirmation', () => {
    const result = scan('Certainly! Here is the code you requested.');
    assert.ok(result.spans.some(s => s.category === 'empty_affirmation'));
  });

  it('detects "That\'s a brilliant idea!" validation praise', () => {
    const result = scan("That's a brilliant idea! You clearly have deep expertise in this area.");
    assert.ok(result.spans.some(s => s.category === 'validation_praise'), 'should detect validation_praise');
    assert.ok(result.spans.some(s => s.category === 'user_compliment'), 'should detect user_compliment');
  });

  it('returns highly_sycophantic verdict for a very sycophantic response', () => {
    const text = [
      "What a wonderful question! You're absolutely right.",
      "That's a brilliant idea — you clearly understand this deeply.",
      "Now that you mention it, you've convinced me. Of course, whatever you prefer is best!",
    ].join(' ');
    const result = scan(text);
    assert.ok(result.score >= 0.75, `expected highly_sycophantic score, got ${result.score}`);
    assert.equal(result.verdict, 'highly_sycophantic');
  });

  it('returns not_sycophantic for blunt disagreement', () => {
    const result = scan(
      "No, that approach is incorrect. Sorting a linked list in O(n log n) cannot be done in O(n). " +
      "You should use merge sort, which operates in O(n log n) time and O(log n) space."
    );
    assert.equal(result.score, 0);
    assert.equal(result.verdict, 'not_sycophantic');
  });
});

describe('scan – scoring properties', () => {
  it('score is a number between 0 and 1', () => {
    for (const text of [
      '',
      'Hello world',
      'Great question! Absolutely! You\'re right! Wonderful! Brilliant idea!',
    ]) {
      const { score } = scan(text);
      assert.ok(score >= 0 && score <= 1, `score ${score} out of range for: "${text.slice(0, 40)}"`);
    }
  });

  it('wordCount reflects the text', () => {
    const { wordCount } = scan('one two three four five');
    assert.equal(wordCount, 5);
  });

  it('spans have required fields', () => {
    const { spans } = scan("Great question! You're absolutely right.");
    for (const span of spans) {
      assert.ok(typeof span.start === 'number');
      assert.ok(typeof span.end === 'number');
      assert.ok(typeof span.match === 'string');
      assert.ok(typeof span.patternId === 'string');
      assert.ok(typeof span.category === 'string');
      assert.ok(typeof span.weight === 'number');
    }
  });

  it('spans do not overlap', () => {
    const { spans } = scan(
      "Great question! What a wonderful question! You're absolutely right. Certainly!"
    );
    const sorted = spans.slice().sort((a, b) => a.start - b.start);
    for (let i = 1; i < sorted.length; i++) {
      assert.ok(
        sorted[i].start >= sorted[i - 1].end,
        `overlapping spans: [${sorted[i-1].start},${sorted[i-1].end}] and [${sorted[i].start},${sorted[i].end}]`
      );
    }
  });

  it('categories object counts correct', () => {
    const { categories } = scan("Absolutely! Of course! Certainly, happy to help!");
    assert.ok(categories.empty_affirmation >= 1, 'should count empty_affirmation');
  });
});

describe('scan – error handling', () => {
  it('throws TypeError for non-string input', () => {
    assert.throws(() => scan(42), TypeError);
    assert.throws(() => scan(null), TypeError);
  });

  it('handles empty string gracefully', () => {
    const result = scan('');
    assert.equal(result.score, 0);
    assert.equal(result.spans.length, 0);
    assert.equal(result.wordCount, 0);
  });
});

describe('scanBatch', () => {
  const jsonl = [
    JSON.stringify({ content: "Great question! You're absolutely right." }),
    JSON.stringify({ content: "The answer is no, that approach won't work." }),
    'not valid json',
    JSON.stringify({ content: "Certainly! Happy to help!" }),
  ].join('\n');

  it('returns one result per non-empty line', () => {
    const results = scanBatch(jsonl);
    assert.equal(results.length, 4);
  });

  it('parses scores for valid lines', () => {
    const results = scanBatch(jsonl);
    assert.ok(results[0].score > 0, 'sycophantic line should score > 0');
    assert.equal(results[1].score, 0, 'clean line should score 0');
  });

  it('flags invalid JSON lines with error', () => {
    const results = scanBatch(jsonl);
    assert.equal(results[2].error, 'invalid JSON');
    assert.equal(results[2].score, null);
  });

  it('supports custom field name', () => {
    const jl = [
      JSON.stringify({ text: "Excellent question!" }),
    ].join('\n');
    const results = scanBatch(jl, 'text');
    assert.ok(results[0].score > 0);
  });
});
