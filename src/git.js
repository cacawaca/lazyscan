import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';

function git(cwd, ...args) {
  const { status, stdout, stderr, error } = spawnSync('git', ['-c', 'core.quotepath=off', ...args], { cwd, encoding: 'utf8', maxBuffer: 1 << 30 });
  if (error) throw new Error(error.code === 'ENOENT' ? 'git was not found.' : error.message);
  return { ok: status === 0, stdout, stderr: stderr.trim() };
}

export const isCommit = (cwd, ref) => !ref.startsWith('-') && git(cwd, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`).ok;

// Lines added since `ref` (its merge base with HEAD), including uncommitted and untracked files.
// Returns Map(absolute path -> Set of line numbers, or null for a whole new file).
export function addedLines(cwd, ref = 'HEAD') {
  const up = git(cwd, 'rev-parse', '--show-cdup'); // relative, so a symlinked folder keeps its name
  if (!up.ok) throw new Error('--diff needs a git repository.');
  const root = resolve(cwd, up.stdout.trim());
  let base = EMPTY_TREE;
  if (isCommit(cwd, ref)) base = git(cwd, 'merge-base', ref, 'HEAD').stdout.trim() || ref;
  else if (ref !== 'HEAD') throw new Error(`Unknown commit or branch: ${ref}`);
  const diff = git(root, 'diff', '--no-ext-diff', '--no-color', '--no-prefix', '--unified=0', '--diff-filter=d', base, '--');
  if (!diff.ok) throw new Error(diff.stderr);
  const files = parseDiff(diff.stdout, root);
  for (const path of git(root, 'ls-files', '--others', '--exclude-standard', '-z').stdout.split('\0').filter(Boolean)) files.set(resolve(root, path), null);
  return files;
}

export function parseDiff(diff, root) {
  const files = new Map();
  let lines = null;
  let left = 0; // lines of the current hunk still to come: a removed line may look like a "+++ name" header
  for (const row of diff.split('\n')) {
    if (left > 0) { if (row[0] === '+' || row[0] === '-') left--; continue; }
    const name = /^\+\+\+ "?(.+?)"?\t?$/.exec(row)?.[1];
    if (name) files.set(resolve(root, name), lines = new Set());
    const hunk = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(row);
    if (!hunk) continue;
    const added = Number(hunk[3] ?? 1);
    left = Number(hunk[1] ?? 1) + added;
    for (let i = 0; i < added; i++) lines?.add(Number(hunk[2]) + i);
  }
  return files;
}
