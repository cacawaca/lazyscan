#!/usr/bin/env node
import { existsSync, readFileSync, statSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { codeFiles, isScannable, isTestPath, RULES, scanText } from '../src/index.js';

const USAGE = `lazyscan - find unfinished code that an AI assistant left behind

Usage:
  lazyscan [file|folder]...           check files (default: the current folder)
  lazyscan --diff                     check only lines you have not committed yet
  lazyscan --diff main                check only lines added since branching off main

Options:
  --errors            report only errors, not warnings
  --only <rules>      run only these rules (comma-separated)
  --skip <rules>      leave out these rules
  --json              machine-readable output
  --version, --help

Rules:
${Object.entries(RULES).map(([name, { severity, message }]) => `  ${name.padEnd(19)} ${severity.padEnd(8)} ${message}`).join('\n')}

In tests, examples and docs only elided-code and deferred are reported.
A comment "lazyscan: ignore" (optionally with rule names) covers its line and the next one;
"lazyscan: ignore-file" covers the file.

Exit codes: 0 nothing found, 1 something found, 2 bad usage or unreadable input.
`;

class UsageError extends Error {}

async function main() {
  const { values, positionals, diff } = await readArguments();
  if (values.version) {
    console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
    return 0;
  }
  if (values.help) { process.stdout.write(USAGE); return 0; }

  const rules = selectRules(values);
  const files = collect(positionals.length ? positionals : ['.']);
  const added = diff && (await import('../src/git.js')).addedLines(process.cwd(), diff);
  const findings = [];
  let checked = 0;
  for (const [path, { file, isTest }] of files) {
    if (added && !added.has(path)) continue;
    checked++;
    const lines = added?.get(path);
    for (const finding of scanText(readFileSync(path, 'utf8'), file, { rules, isTest })) {
      if (lines && !touches(finding, lines)) continue;
      findings.push({ file, ...finding });
    }
  }
  if (values.json) console.log(JSON.stringify({ checked, findings }, null, 2));
  else report(findings, checked);
  return findings.length ? 1 : 0;
}

// `--diff` takes an optional value, which parseArgs does not support.
async function readArguments() {
  const args = process.argv.slice(2);
  const { values, positionals, tokens } = parseArgs({
    args: args.map((arg) => (arg === '--diff' ? '--diff=' : arg)),
    allowPositionals: true, tokens: true,
    options: {
      diff: { type: 'string' }, errors: { type: 'boolean' }, only: { type: 'string' }, skip: { type: 'string' }, json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' }, version: { type: 'boolean', short: 'v' },
    },
  });
  let diff = values.diff;
  if (diff === '') {
    diff = 'HEAD';
    const at = tokens.findIndex((t) => t.name === 'diff');
    const next = tokens[at + 1];
    if (next?.kind === 'positional' && !existsSync(next.value)) {
      const { isCommit } = await import('../src/git.js');
      if (!isCommit(process.cwd(), next.value)) throw new UsageError(`"${next.value}" is neither a commit nor an existing path.`);
      diff = next.value;
      positionals.splice(positionals.indexOf(next.value), 1);
    }
  }
  return { values, positionals, diff };
}

function selectRules({ errors, only, skip }) {
  const parse = (list) => (list ?? '').split(',').map((name) => name.trim()).filter(Boolean);
  const unknown = [...parse(only), ...parse(skip)].find((name) => !RULES[name]);
  if (unknown) throw new UsageError(`Unknown rule: ${unknown}. Run lazyscan --help for the list.`);
  return Object.keys(RULES).filter((name) => (!only || parse(only).includes(name)) && !parse(skip).includes(name) && (!errors || RULES[name].severity === 'error'));
}

// Map(absolute path -> { file: shown path, isTest }). Test folders are recognised below the given folder, not above it.
function collect(paths) {
  const files = new Map();
  const add = (path, isTest) => files.set(resolve(path), { file: shown(path), isTest });
  for (const path of paths) {
    if (statSync(path).isDirectory()) for (const file of codeFiles(path)) add(file, isTestPath(relative(path, file)));
    else if (isScannable(path)) add(path, isTestPath(relative('.', path)));
    else console.error(`Skipped ${path}: not a supported code file.`);
  }
  return files;
}

function shown(file) {
  const path = relative('.', file);
  return (path.startsWith('..') ? file : path).replaceAll('\\', '/');
}

function touches({ line, endLine }, lines) {
  for (let i = line; i <= endLine; i++) if (lines.has(i)) return true;
  return false;
}

function report(findings, checked) {
  for (const { file, line, severity, rule, message, excerpt } of findings) console.log(`${file}:${line}  ${severity}  ${rule}\n    ${excerpt}\n    ${message}\n`);
  const count = (severity) => findings.filter((f) => f.severity === severity).length;
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  console.log(findings.length
    ? `${plural(count('error'), 'error')}, ${plural(count('warning'), 'warning')} in ${plural(new Set(findings.map((f) => f.file)).size, 'file')} (${plural(checked, 'file')} checked)`
    : `Nothing found (${plural(checked, 'file')} checked)`);
}

process.stdout.on('error', (error) => { if (error.code !== 'EPIPE') throw error; process.exit(); });

try {
  process.exitCode = await main();
} catch (error) {
  if (error.code?.startsWith('ERR_PARSE_ARGS')) console.error(`${error.message}\n\n${USAGE}`);
  else if (error.code === 'ENOENT') console.error(`No such file or folder: ${error.path}`);
  else console.error(error.message);
  process.exitCode = 2;
}
