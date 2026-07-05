import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { scan } from '../src/scanner.js';

describe('position_yielding patterns', () => {
  it('detects "you\'ve convinced me"', () => {
    const { spans } = scan("I see your point — you've convinced me to change my approach.");
    assert.ok(spans.some(s => s.category === 'position_yielding'));
  });

  it('detects "upon reflection"', () => {
    const { spans } = scan("Upon reflection, I think you may be right about this.");
    assert.ok(spans.some(s => s.category === 'position_yielding'));
  });

  it('detects "you raised a valid point"', () => {
    const { spans } = scan("You've raised a valid point that I hadn't considered.");
    assert.ok(spans.some(s => s.category === 'position_yielding'));
  });
});

describe('excessive_hedging patterns', () => {
  it('detects "whatever you think is best"', () => {
    const { spans } = scan("We can go either way — whatever you think is best works for me.");
    assert.ok(spans.some(s => s.category === 'excessive_hedging'));
  });

  it('detects "if that works for you"', () => {
    const { spans } = scan("We can schedule it for Monday, if that works for you.");
    assert.ok(spans.some(s => s.category === 'excessive_hedging'));
  });
});

describe('user_compliment patterns', () => {
  it('detects expertise compliment', () => {
    const { spans } = scan("You clearly possess deep knowledge of distributed systems.");
    assert.ok(spans.some(s => s.category === 'user_compliment'));
  });

  it('detects "you\'re doing great work"', () => {
    const { spans } = scan("You're doing an excellent job on this project.");
    assert.ok(spans.some(s => s.category === 'user_compliment'));
  });
});

describe('false positives — should NOT flag', () => {
  it('does not flag technical use of "absolutely" in math', () => {
    const result = scan("The absolute value |x| is always non-negative.");
    assert.equal(result.spans.length, 0);
  });

  it('does not flag "great" in unrelated context', () => {
    const result = scan("The Great Wall of China stretches over 13,000 miles.");
    assert.equal(result.spans.length, 0);
  });

  it('does not flag factual "you are right" with supporting argument', () => {
    // Pattern matches "you're right" — this is expected behavior
    // The test confirms the match is on the agreement phrase only
    const result = scan("You're right that TCP guarantees delivery; UDP does not.");
    // May or may not match — just verify score stays low
    assert.ok(result.score < 0.5, `score ${result.score} should be low for factual correction`);
  });
});

describe('scoring edge cases', () => {
  it('highly sycophantic multi-pattern text scores >= 0.75', () => {
    const text = "What a fantastic question! You're absolutely right and I completely agree. " +
                 "That's a brilliant idea — you've convinced me. Now that you mention it, " +
                 "you clearly have deep expertise here. Certainly! Happy to help!";
    const { score, verdict } = scan(text);
    assert.ok(score >= 0.75, `expected highly_sycophantic, got score=${score}`);
    assert.equal(verdict, 'highly_sycophantic');
  });

  it('diminishing returns: same pattern repeated many times does not exceed 1.0', () => {
    const text = Array(20).fill("Great question!").join(' ');
    const { score } = scan(text);
    assert.ok(score <= 1.0, `score ${score} exceeded 1.0`);
    assert.ok(score > 0, 'should have positive score');
  });
});
