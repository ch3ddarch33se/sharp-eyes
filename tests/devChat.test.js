import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chatEnv, chatMiddleware } from '../vite.config.js';

// /api/chat on this computer (npm run dev, npm run preview): the deployed handler, behind Vite.
const root = fileURLToPath(new URL('..', import.meta.url));
const FAKE = 'made-up-key-for-a-test-0000-K1';

function call(mw, { method = 'GET', body = '', headers = {} } = {}) {
  const req = Readable.from(body ? [Buffer.from(body)] : []);
  Object.assign(req, { method, headers: { host: 'localhost:4207', ...headers }, socket: { remoteAddress: '127.0.0.1' } });
  return new Promise((resolve) => {
    const res = {
      statusCode: 0,
      headers: {},
      setHeader(n, v) {
        this.headers[n.toLowerCase()] = v;
      },
      end(text) {
        resolve({ status: this.statusCode, headers: this.headers, body: JSON.parse(text) });
      },
    };
    mw(req, res);
  });
}

test('only the three variables the handler reads are handed to it', () => {
  assert.deepEqual(chatEnv({ ALIBABA_API_KEY: 'a', ALIBABA_MODEL: 'b', ALIBABA_BASE_URL: 'https://c', HOME: '/x', VITE_X: 'y', SECRET: 'z' }), {
    ALIBABA_API_KEY: 'a',
    ALIBABA_MODEL: 'b',
    ALIBABA_BASE_URL: 'https://c',
  });
  assert.deepEqual(chatEnv({}), {});
});

test('with no variables it says "ai: false", as the site does; with a key it says true', async () => {
  const off = await call(chatMiddleware({}));
  assert.equal(off.status, 200);
  assert.equal(off.body.ai, false);
  assert.match(off.headers['content-type'], /^application\/json/);
  assert.equal(off.headers['cache-control'], 'no-store');
  const on = await call(chatMiddleware({ ALIBABA_API_KEY: FAKE }));
  assert.equal(on.body.ai, true);
  assert.ok(!JSON.stringify(on).includes(FAKE));
});

test('POSTs go through the same checks as on the site, and the provider is never asked without a key', async () => {
  let asked = 0;
  const mw = chatMiddleware({}, { fetchImpl: async () => (asked++, { ok: false, status: 500, json: async () => ({}) }) });
  const json = { 'content-type': 'application/json', origin: 'http://localhost:4207' };
  const out = await call(mw, { method: 'POST', headers: json, body: JSON.stringify({ character: 'citizen', text: 'hi' }) });
  assert.deepEqual([out.status, out.body.reason], [503, 'not_configured']);
  const stranger = await call(mw, { method: 'POST', headers: { ...json, origin: 'https://elsewhere.example' }, body: '{}' });
  assert.equal(stranger.status, 403);
  const big = await call(mw, { method: 'POST', headers: json, body: 'x'.repeat(20000) });
  assert.equal(big.status, 413);
  assert.equal(asked, 0);
});

// A real build into a folder of its own, with made-up values in the environment.
test('a build carries none of the variables', async () => {
  const { build } = await import('vite');
  const out = mkdtempSync(join(tmpdir(), 'se-build-'));
  const saved = { ...process.env };
  Object.assign(process.env, { ALIBABA_API_KEY: FAKE, ALIBABA_BASE_URL: 'https://made-up.example/v1', ALIBABA_MODEL: 'made-up-model-K1' });
  try {
    await build({ root, configFile: join(root, 'vite.config.js'), logLevel: 'silent', build: { outDir: out, emptyOutDir: true } });
    const files = [];
    const walk = (dir) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) walk(p);
        else files.push(p);
      }
    };
    walk(out);
    assert.ok(files.some((f) => f.endsWith('.js') && readFileSync(f, 'utf8').includes('/api/chat')), 'the game itself was built and read');
    for (const f of files) {
      const text = readFileSync(f, 'latin1');
      for (const v of [FAKE, 'made-up.example', 'made-up-model-K1']) assert.ok(!text.includes(v), `${v} in ${f}`);
    }
  } finally {
    process.env = saved;
    rmSync(out, { recursive: true, force: true });
  }
});
