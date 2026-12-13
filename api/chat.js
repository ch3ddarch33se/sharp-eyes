// POST /api/chat: one line of dialogue from the model, for the game on this same site.
// GET  /api/chat: whether a model is set up (so the game never waits for nothing).
//
// The key is read from the environment variable ALIBABA_API_KEY and from nowhere else.
// Everything that decides what happens is in _core.js and _config.js.

import { createChatHandler } from './_core.js';

const handle = createChatHandler();

export default async function handler(req, res) {
  // On Vercel these headers are set by the platform, not by the caller.
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || '')
    .split(',')[0]
    .trim();
  let out;
  try {
    let body;
    try {
      body = req.body; // parsed by the platform; reading it throws when the JSON is broken
    } catch {
      body = '{'; // refused as bad JSON by the handler, after its other checks
    }
    out = await handle({ method: req.method, headers: req.headers, body, ip });
  } catch {
    out = { status: 500, body: { ok: false, reason: 'server' }, headers: {} };
  }
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  for (const [name, value] of Object.entries(out.headers || {})) res.setHeader(name, value);
  res.status(out.status).json(out.body);
}
