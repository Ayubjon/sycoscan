import { CATEGORIES } from './patterns.js';

const RESET = '\x1b[0m';
const BOLD  = '\x1b[1m';
const DIM   = '\x1b[2m';
const RED   = '\x1b[31m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';

function scoreColor(score) {
  if (score >= 0.75) return RED;
  if (score >= 0.50) return YELLOW;
  if (score >= 0.25) return '\x1b[93m'; // bright yellow
  return GREEN;
}

function verdictLabel(v) {
  return {
    highly_sycophantic:    'HIGHLY SYCOPHANTIC',
    moderately_sycophantic:'MODERATELY SYCOPHANTIC',
    mildly_sycophantic:    'MILDLY SYCOPHANTIC',
    not_sycophantic:       'NOT SYCOPHANTIC',
  }[v] ?? v.toUpperCase();
}

/**
 * Annotate text with ANSI colours at match positions.
 */
function annotateText(text, spans, useColor) {
  if (!useColor || spans.length === 0) return text;
  const sorted = spans.slice().sort((a, b) => a.start - b.start);
  let result = '';
  let cursor = 0;
  for (const span of sorted) {
    result += text.slice(cursor, span.start);
    const col = CATEGORIES[span.category]?.color ?? YELLOW;
    result += col + BOLD + text.slice(span.start, span.end) + RESET;
    cursor = span.end;
  }
  result += text.slice(cursor);
  return result;
}

/**
 * Format a single scan result for terminal output.
 */
export function formatText(result, text, { color = true, showSpans = false } = {}) {
  const c = color;
  const sc = scoreColor(result.score);
  const lines = [];

  lines.push('');
  lines.push(`${BOLD}Score:${RESET}   ${c ? sc : ''}${result.score.toFixed(3)}${c ? RESET : ''}  ${c ? sc + BOLD : ''}[${verdictLabel(result.verdict)}]${c ? RESET : ''}`);
  lines.push(`${DIM}Words:${RESET}   ${result.wordCount}`);

  if (Object.keys(result.categories).length > 0) {
    lines.push('');
    lines.push(`${BOLD}Detected categories:${RESET}`);
    for (const [cat, count] of Object.entries(result.categories)) {
      const info = CATEGORIES[cat] ?? { label: cat, color: '' };
      const col = c ? info.color : '';
      lines.push(`  ${col}${info.label}${c ? RESET : ''}  ×${count}`);
    }
  }

  if (showSpans && result.spans.length > 0) {
    lines.push('');
    lines.push(`${BOLD}Matched spans:${RESET}`);
    for (const span of result.spans) {
      const info = CATEGORIES[span.category] ?? { label: span.category, color: '' };
      const col = c ? info.color : '';
      lines.push(`  [${span.start}:${span.end}] ${col}"${span.match}"${c ? RESET : ''}  (${info.label}, w=${span.weight})`);
    }
  }

  if (text && showSpans) {
    lines.push('');
    lines.push(`${BOLD}Annotated text:${RESET}`);
    lines.push(annotateText(text, result.spans, c));
  }

  lines.push('');
  return lines.join('\n');
}

/**
 * Format a single scan result as JSON.
 */
export function formatJson(result) {
  return JSON.stringify(result, null, 2);
}

/**
 * Format batch results as JSON array.
 */
export function formatBatchJson(results) {
  return JSON.stringify(results, null, 2);
}

/**
 * Format batch results as TSV.
 */
export function formatBatchTsv(results) {
  const header = 'line\tscore\tverdict\tmatches\terror';
  const rows = results.map(r =>
    [r.line, r.score ?? '', r.verdict ?? '', r.spans?.length ?? '', r.error ?? ''].join('\t')
  );
  return [header, ...rows].join('\n');
}
