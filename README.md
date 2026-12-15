# Sharp Eyes

A short first-person browser game for a dystopian story project. You are a citizen. Every
morning is the Daily Walk: a looping hallway where you turn back if something has changed
and keep walking if nothing has. Then the exit screen scores you, the rest of the day is
yours to wander, and you go home and sleep. Day 1 takes three to five minutes.

Mild horror and flickering lights.

## Run it

```bash
npm install
npm run dev
```

The offline build (`npm run build`, then `npm run preview`) plays the whole game with no
internet. Tests: `npm test`.

## Layout

- `src/data/` — every line of in-world text, dialogue and lore, kept apart from the code.
  `days.js` is what each day contains and every number that tunes it (how long the walk
  is, the clock, the scoring); `canon.js` is the story the world comes from (Draft 3 in
  `docs/build-brief.md`), word for word; `anomalies.js` is what can change in the hallway.
- `src/scenes/`, `src/engine/`, `src/game/`, `src/ui/`, `src/audio/` — the game.
- `api/` — one small server function, `/api/chat`, used for typed conversations.
- `docs/` — the build brief and the world bible.

## Typed conversations and the API key

Every character has hand-written replies, and the game is complete with only those.
If a model is set up, `/api/chat` asks it for a reply first and falls back to the
hand-written line on any error, timeout or limit. After the walk the model is also given the
character's hand-written lines on whatever it is asked about, so that it tells the same story
and does not make things up.

**The API key is never in this repository.** It is read from an environment variable on the
server. In Vercel: open the project, then Environment Variables.

| Variable | Needed | What it is |
| --- | --- | --- |
| `ALIBABA_API_KEY` | for AI replies | The provider key, or several separated by vertical bars or commas. |
| `ALIBABA_BASE_URL` | for keys from another service | That service's address. It starts with `https://` and usually ends in `/v1`. |
| `ALIBABA_MODEL` | optional | Model id. Overrides `model` in `api/_config.js`. |

A key only works at the address of the service that issued it. Without `ALIBABA_BASE_URL` the
game uses the address for ordinary pay-as-you-go Alibaba Cloud Model Studio keys from the
Singapore region, which start with `sk-`. (Alibaba does not allow Token Plan and Coding Plan
keys in the backend of an app: they are for coding tools only.) Keys from any other
OpenAI-compatible service need their own address next to them. If it is a private address,
keep it out of this repository like the key.

With several keys, each request uses the next one in the list. A key the provider refuses
sits out for six hours (one minute after "too many requests"), and the next one is tried at
once. Take refused keys out of the list: every new copy of the function has to find them
again, and the player waits while it does. On your own computer the keys and the address can
be kept in `.env.local`, which git ignores; a test checks that neither is in any other file.

The default address, the model, the timeout and the limits are in `api/_config.js`. With no
key, or with an address that is not an `https://` one, the function answers "not set up" and
the game uses its own lines. If replies stay hand-written with a key set, the function's log
in Vercel says what the provider answered (for example `401 invalid_api_key`), and for which
key in the list (`key 3 of 18`).

`/api/chat` is public, so it is limited:

- only requests from the site's own pages are accepted (other websites are refused; a
  script that fakes its headers is not, which is what the other limits are for);
- the browser sends only a character, a place, up to 200 typed characters and a few earlier
  lines; the prompt, model and reply length are fixed on the server;
- per-address and overall rate limits, kept in memory.

These slow abuse down. The hard ceiling on spending belongs on the key itself, in the
provider's console (on each key, if there are several).

## Credits

Hallway rules adapted from *The Exit 8* by Kotake Create. Full credits, including AI use,
are on the game's credits screen.
