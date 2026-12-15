import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { parseKeys } from '../api/_keys.js';
import { AI } from '../api/_config.js';

// This repository is public. Nothing that looks like a key may be in it. The real keys may be
// kept in .env.local, which git ignores: that one file is left out here and checked below.
const root = fileURLToPath(new URL('..', import.meta.url));
const SKIP = new Set(['node_modules', 'dist', '.git', '.vercel', 'package-lock.json', '.DS_Store', 'assignment.pdf', '.env', '.env.local']);
const KEY_SHAPES = [
  /sk-[A-Za-z0-9_-]{8,}/,
  /cs_[A-Za-z0-9_-]{30,}/,
  /sk_(live|test)_[A-Za-z0-9]+/,
  /AKIA[0-9A-Z]{16}/,
  /LTAI[A-Za-z0-9]{12,}/,
  /(ghp|gho|ghu|ghs)_[A-Za-z0-9]{20,}/,
  /AIza[0-9A-Za-z_-]{30,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY/,
  /Bearer [A-Za-z0-9._-]{20,}/,
  /(api[_-]?key|secret|password)["']?\s*[:=]\s*["'][A-Za-z0-9+/_=-]{16,}["']/i,
];

function files(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files(path, out);
    else out.push(path);
  }
  return out;
}

test('no file in the project contains anything shaped like a key', () => {
  for (const path of files(root)) {
    if (path.endsWith('secrets.test.js')) continue;
    const text = readFileSync(path, 'utf8');
    for (const shape of KEY_SHAPES) {
      const hit = text.match(shape);
      assert.ok(!hit, `${path.replace(root, '')} contains something shaped like a key (${shape})`);
    }
  }
});

test('env files and the assignment sheet are ignored by git', () => {
  const ignore = readFileSync(join(root, '.gitignore'), 'utf8').split('\n').map((l) => l.trim());
  for (const need of ['.env', '.env.local', 'docs/assignment.pdf']) assert.ok(ignore.includes(need), `.gitignore is missing ${need}`);
});

test('git holds no env file', (t) => {
  let tracked;
  try {
    tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    t.skip('not a git checkout');
    return;
  }
  assert.deepEqual(tracked.split('\n').filter((path) => /(^|\/)\.env/.test(path)), []);
});

// Whatever shape the real keys have: none of them is anywhere else, the built game included.
// Nor is a private provider address, if one is set there.
test('no key and no private address from this computer\'s .env.local is in any other file', (t) => {
  const own = join(root, '.env.local');
  if (!existsSync(own)) {
    t.skip('no .env.local here');
    return;
  }
  const secrets = Object.values(parseEnv(readFileSync(own, 'utf8')))
    .flatMap((value) => parseKeys(value))
    .filter((v) => v.length >= 16)
    .map((v) => (/^https?:/i.test(v) ? new URL(v).hostname : v))
    .filter((v) => !AI.baseUrl.includes(v)); // the address in the config is public
  const built = join(root, 'dist');
  for (const path of [...files(root), ...(existsSync(built) ? files(built) : [])]) {
    const text = readFileSync(path, 'utf8');
    assert.ok(!secrets.some((v) => text.includes(v)), `${path.replace(root, '')} contains a key or the private address from .env.local`);
  }
});

test('the browser code never names the key or the provider address', () => {
  for (const path of files(join(root, 'src'))) {
    const text = readFileSync(path, 'utf8');
    assert.ok(!/ALIBABA_API_KEY|aliyuncs\.com|Authorization/.test(text), `${path.replace(root, '')} must not know about the provider`);
  }
});
