import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDiff } from '../src/git.js';

const BIN = fileURLToPath(new URL('../bin/lazyscan.js', import.meta.url));
let dir;
const run = (...args) => spawnSync(process.execPath, [BIN, ...args], { cwd: dir, encoding: 'utf8' });
const git = (...args) => {
  const { status, stderr } = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@localhost', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd: dir, encoding: 'utf8' });
  assert.equal(status, 0, stderr);
};
const found = (...args) => JSON.parse(run('--json', ...args).stdout).findings.map((f) => `${f.file}:${f.line}`);

before(() => {
  dir = mkdtempSync(join(tmpdir(), 'lazyscan-'));
  mkdirSync(join(dir, 'src'));
  mkdirSync(join(dir, 'node_modules'));
  writeFileSync(join(dir, 'node_modules', 'x.js'), '// ... existing code ...\n');
  writeFileSync(join(dir, 'src', 'old.js'), 'a();\n// ... existing code ...\nb();\n');
  writeFileSync(join(dir, 'src', 'ok.js'), 'a();\n');
});
after(() => rmSync(dir, { recursive: true, force: true }));

test('exit codes and output', () => {
  assert.equal(run('src/ok.js').status, 0);
  const { status, stdout } = run();
  assert.equal(status, 1);
  assert.match(stdout, /^src\/old\.js:2 {2}error {2}elided-code\n/);
  assert.match(stdout, /1 error, 0 warnings in 1 file \(2 files checked\)/);
  assert.equal(run('--skip', 'elided-code').status, 0);
  assert.equal(run('--only', 'deferred').status, 0);
  assert.equal(run('--only', 'nope').status, 2);
  assert.equal(run('--nope').status, 2);
  assert.equal(run('--help').status, 0);
  const missing = run('missing.js');
  assert.deepEqual([missing.status, missing.stderr.split('\n').length], [2, 2]);
});

test('--errors hides warnings', () => {
  writeFileSync(join(dir, 'src', 'warn.js'), 'try { a() } catch {}\n');
  assert.equal(run('src/warn.js').status, 1);
  assert.equal(run('--errors', 'src/warn.js').status, 0);
  rmSync(join(dir, 'src', 'warn.js'));
});

test('--diff reports only added lines', () => {
  assert.equal(run('--diff').status, 2, 'not a repository');
  git('init', '-q', '-b', 'main');
  assert.deepEqual(found('--diff'), ['src/old.js:2'], 'no commits yet: everything is new');
  git('add', 'src');
  git('commit', '-q', '-m', 'one');
  writeFileSync(join(dir, 'src', 'old.js'), 'a();\n// ... existing code ...\nb();\nconst k = "changeme";\n');
  writeFileSync(join(dir, 'src', 'новый файл.js'), '// ... existing code ...\n');
  assert.deepEqual(found('--diff'), ['src/old.js:4', 'src/новый файл.js:1']);
  const inside = spawnSync(process.execPath, [BIN, '--json', '--diff'], { cwd: join(dir, 'src'), encoding: 'utf8' });
  assert.deepEqual(JSON.parse(inside.stdout).findings.map((f) => f.file), ['old.js', 'новый файл.js']);
  git('checkout', '-q', '-b', 'feature');
  git('commit', '-q', '-a', '-m', 'two');
  rmSync(join(dir, 'src', 'новый файл.js'));
  assert.deepEqual(found('--diff'), []);
  assert.deepEqual(found('--diff', 'main', 'src'), ['src/old.js:4']);
  assert.equal(run('--diff', 'no-such-branch').status, 2);
});

test('parseDiff is not confused by removed lines that look like headers', () => {
  const diff = '--- a.js\n+++ a.js\n@@ -1 +1,2 @@\n--- b.js\n+++ b.js\n+x\n@@ -9,0 +11 @@\n+y\n';
  const [[, lines], ...rest] = parseDiff(diff, dir);
  assert.deepEqual([[...lines], rest.length], [[1, 2, 11], 0]);
});
