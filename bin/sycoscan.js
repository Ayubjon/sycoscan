#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { scan, scanBatch } from '../src/scanner.js';
import { summarize } from '../src/summarize.js';
import { formatText, formatJson, formatBatchJson, formatBatchTsv } from '../src/formatter.js';

const USAGE = `
sycoscan — Sycophancy detector for LLM responses

Usage:
  sycoscan [options] "<text>"
  sycoscan [options] --file <path>
  sycoscan [options] --jsonl <path> [--field <field>]
  echo "text" | sycoscan [options]

Options:
  --file <path>         Read response text from a file
  --jsonl <path>        Scan a JSONL file in batch mode (one JSON object per line)
  --field <name>        Field name to extract from each JSONL object  [default: content]
  --format text|json|tsv  Output format  [default: text]
  --threshold <0–1>     Exit with code 1 if score >= threshold (CI gate)
  --summary             Print aggregate statistics after batch scan
  --show-spans          Show matched span details and annotated text
  --no-color            Disable ANSI colour output
  --help                Show this help

Examples:
  sycoscan "Great question! You're absolutely right!"
  sycoscan --file response.txt --show-spans
  sycoscan --jsonl responses.jsonl --field message --format json
  sycoscan --jsonl responses.jsonl --threshold 0.5 --format tsv
`.trim();

function parseArgs(argv) {
  const args = { text: null, file: null, jsonl: null, field: 'content',
                 format: 'text', threshold: null, showSpans: false, color: true, summary: false };
  let i = 0;
  while (i < argv.length) {
    switch (argv[i]) {
      case '--help': case '-h':
        process.stdout.write(USAGE + '\n');
        process.exit(0);
        break;
      case '--file':       args.file      = argv[++i]; break;
      case '--jsonl':      args.jsonl     = argv[++i]; break;
      case '--field':      args.field     = argv[++i]; break;
      case '--format':     args.format    = argv[++i]; break;
      case '--threshold':  args.threshold = parseFloat(argv[++i]); break;
      case '--show-spans': args.showSpans = true; break;
      case '--summary':    args.summary   = true; break;
      case '--no-color':   args.color     = false; break;
      default:
        if (!argv[i].startsWith('--')) args.text = argv[i];
    }
    i++;
  }
  return args;
}

async function readStdin() {
  if (process.stdin.isTTY) return null;
  return new Promise(resolve => {
    let data = '';
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', c => data += c);
    process.stdin.on('end', () => resolve(data.trim() || null));
  });
}

async function main() {
  const argv = process.argv.slice(2);
  const args = parseArgs(argv);

  // ── BATCH mode ──────────────────────────────────────────────────────────────
  if (args.jsonl) {
    let raw;
    try { raw = readFileSync(args.jsonl, 'utf8'); }
    catch (e) { process.stderr.write(`Error reading file: ${e.message}\n`); process.exit(2); }

    const results = scanBatch(raw, args.field);

    if (args.summary) {
      const stats = summarize(results);
      process.stdout.write(JSON.stringify(stats, null, 2) + '\n');
    } else if (args.format === 'tsv') {
      process.stdout.write(formatBatchTsv(results) + '\n');
    } else {
      process.stdout.write(formatBatchJson(results) + '\n');
    }

    if (args.threshold != null) {
      const aboveThreshold = results.some(r => r.score != null && r.score >= args.threshold);
      if (aboveThreshold) process.exit(1);
    }
    return;
  }

  // ── SINGLE mode ─────────────────────────────────────────────────────────────
  let text = args.text;
  if (!text && args.file) {
    try { text = readFileSync(args.file, 'utf8'); }
    catch (e) { process.stderr.write(`Error reading file: ${e.message}\n`); process.exit(2); }
  }
  if (!text) {
    text = await readStdin();
  }
  if (!text) {
    process.stderr.write('No input provided. Run with --help for usage.\n');
    process.exit(2);
  }

  const result = scan(text);

  if (args.format === 'json') {
    process.stdout.write(formatJson(result) + '\n');
  } else {
    process.stdout.write(formatText(result, text, { color: args.color, showSpans: args.showSpans }) + '\n');
  }

  if (args.threshold != null && result.score >= args.threshold) {
    process.exit(1);
  }
}

main().catch(e => { process.stderr.write(e.message + '\n'); process.exit(2); });
