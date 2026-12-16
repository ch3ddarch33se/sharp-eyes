import { defineConfig, loadEnv } from 'vite';
import { createChatHandler } from './api/_core.js';
import { AI } from './api/_config.js';

// /api/chat on this computer too, for `npm run dev` and `npm run preview`: the same handler the
// deployed function uses (api/_core.js), so the model can be tried before anything is pushed.
//
// The environment is read here, on the server side only, and only the three variables the
// handler needs are handed to it. Nothing of it is put into import.meta.env or the bundle (Vite
// only exposes VITE_ variables there, and none of these is one). With no variables set the
// answer is "ai: false", exactly as on the site, and the game uses its hand-written lines.

// Only the variables the handler reads.
export function chatEnv(all, config = AI) {
  const out = {};
  for (const name of [config.keyEnv, config.baseUrlEnv, config.modelEnv]) {
    if (typeof all[name] === 'string' && all[name]) out[name] = all[name];
  }
  return out;
}

// Reads a request body as text, up to `limit` bytes. -> the text, or null when it is bigger.
function readBody(req, limit) {
  return new Promise((resolve) => {
    const parts = [];
    let size = 0;
    let done = false;
    const end = (value) => {
      if (done) return;
      done = true;
      resolve(value);
    };
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        end(null);
        return;
      }
      parts.push(chunk);
    });
    req.on('end', () => end(Buffer.concat(parts).toString('utf8')));
    req.on('error', () => end(null));
  });
}

// A connect middleware answering /api/chat with the shared handler. Exported for the tests.
export function chatMiddleware(env, options = {}) {
  const config = options.config || AI;
  const handle = createChatHandler({ config, env: chatEnv(env, config), ...options });
  return async function chat(req, res) {
    let out;
    try {
      const body = req.method === 'POST' ? await readBody(req, config.maxBodyBytes * 2) : undefined;
      out =
        body === null
          ? { status: 413, body: { ok: false, reason: 'size' }, headers: {} }
          : await handle({ method: req.method, headers: req.headers, body, ip: (req.socket && req.socket.remoteAddress) || '' });
    } catch {
      out = { status: 500, body: { ok: false, reason: 'server' }, headers: {} };
    }
    res.statusCode = out.status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    for (const [name, value] of Object.entries(out.headers || {})) res.setHeader(name, value);
    res.end(JSON.stringify(out.body));
  };
}

function chatApi() {
  let chat = null;
  // Returns nothing: a function returned from these hooks would be run after Vite's own middleware.
  const mount = (server) => {
    server.middlewares.use('/api/chat', (req, res) => chat(req, res));
  };
  return {
    name: 'sharp-eyes-chat',
    configResolved(config) {
      chat = chatMiddleware(loadEnv(config.mode, process.cwd(), ''));
    },
    configureServer: mount,
    configurePreviewServer: mount,
  };
}

// Relative base so the built game also runs from `npm run preview` or any static host.
export default defineConfig({
  base: './',
  plugins: [chatApi()],
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 900,
  },
  server: { port: 5173 },
  preview: { port: 4173 },
});
