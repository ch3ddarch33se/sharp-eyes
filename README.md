# Sharp Eyes

A first-person browser game for a dystopian story project. You are a citizen. It is Monday,
seven in the morning, and Mom is in the kitchen. School and the Daily Walk are due at nine, your
shift starts at half past three, and nobody makes you do any of it: they phone, then they
knock, and after that it depends.

Walk the city, talk to anyone, knock on any door, get down on the floor and read what people
left where nobody looks. At the north end is the Daily Walk, a looping hallway where you turn
back if something has changed and keep walking if nothing has. Eight right answers in a row
and there are stairs up into the daylight. You can also give up. There are twelve endings, and
the title screen keeps a list of the ones you have found.

Mild horror, some blood, sudden scares and flickering lights.

**Play it:** https://sharp-eyes.vercel.app

## Controls

| Key | Does |
| --- | --- |
| Mouse | look around |
| W A S D | walk |
| Left Ctrl | run (outdoors) |
| Left Shift | crawl: slower, and you see what is down there |
| Space | jump |
| E or click | use, talk, read |
| M | map |
| Tab | what you have noticed |
| Esc | closes whatever is open; with nothing open, the menu |

Every key but Esc can be changed under Controls, on the title screen or in the menu. The menu
covers the whole screen, so stopping the game does not help in the hallway.

At a showcase, **F9** (or Alt+Shift+R) puts everything back to the title screen for the next
player, settings and changed keys included.

## Run it

```bash
npm install
npm run dev
```

Tests: `npm test`. `npm run build` and then `npm run preview` serves the finished game.

**With no internet:** `npm run offline` puts the whole game into one file,
`sharp-eyes-offline.html`. Double-click it, or carry it on a USB stick: it needs no server
and no connection. Conversations then use the hand-written lines.

**With the AI on your own computer:** put the variables below in a file called `.env.local`
(git ignores it). `npm run dev` and `npm run preview` then answer `/api/chat` themselves, with
the same code as the live site; the key stays on the server side.

## Layout

- `src/data/` — every line of in-world text, dialogue and lore, kept apart from the code.
  Lines written for the game, not taken from the story or the world bible, are marked `NEW`.
  - `duties.js`: what is due when (school, the walk, work), who calls about it, what it costs
  - `endings.js`: the twelve endings, their cards and their hints
  - `routines.js`: what kinds of people there are, and what each is out doing
  - `world.js`: things to notice in the city, street signs, what happens if you are reported
  - `streetLife.js`: what people say to each other, and the events of the day
  - `doors.js`: what is behind every door
  - `lowDown.js`: what is drawn and written below the knee
  - `traffic.js`: the cars, the bus and the ticket machine
  - `cityToys.js`, `eastSide.js`, `westSide.js`: things to use, the school and the wall, the old
    station and Processing
  - `home.js`: your own home, the telephone and who comes to the door
  - `anomalies.js`: what can change in the hallway
  - `days.js`: what each day contains and the numbers that tune it (the clock, the scoring)
  - `dialogue/`: hand-written replies for everyone you can talk to (`common.js` by kind of
    person, `parent.js` for Mom), and how they react to odd lines
  - `canon.js`: the story the world comes from (Draft 3 in `docs/build-brief.md`), word for word
- `src/game/schedule.js`, `src/game/looks.js`: where each of the townspeople goes and when, and
  what they wear and carry that day. These are written rules, not a model: the same with no internet.
- `src/scenes/`, `src/engine/`, `src/game/`, `src/ui/`, `src/audio/`: the game. Models,
  textures, sounds and music are all made by this code; there are no asset files.
- `api/` — one small server function, `/api/chat`, used for typed conversations.
- `docs/` — the build brief and the world bible.

## Typed conversations and the API key

Every character has hand-written replies, and the game is complete with only those.
If a model is set up, `/api/chat` asks it for a reply first and falls back to the
hand-written line on any error, timeout or limit. The model is also given the character's
hand-written lines on whatever it is asked about, so that it tells the same story and does
not make things up.

Nothing the player types is refused. People react to it the way people in this city would.
`src/game/topicGuard.js` says what kind of line it is (homework, code, writing, a web search,
a trick, something dangerous, something rude, or someone who is hurting). Those odd lines never
reach the model, so they cost nothing: the game answers them itself with the reactions in
`src/data/dialogue/reactions.js`. The first odd question gets a puzzled laugh or a glance at a
phone; the next one, an excuse and a walk away. Something dangerous gets you reported: people
stare, and two officials in grey coats come looking for you. Rudeness ends the conversation.
Someone who is hurting gets quiet kindness, never a report. The kiosk is a machine: it never
walks away, but it logs and reports.

What the game itself has decided is always said in its own words, with no model: somebody
agrees to come along or walks off, tells you the one thing they know, the kiosk files a
report, or it is a plain fact (the time, the bus, what is due).

Only ordinary talk goes to the model. It ends its reply with `[leaves]` or `[reports]` when the
person walks off or reports you; the server reads the tag, takes it off, and answers
`{ ok: true, reply, act }`. A report only counts for a line that could frighten somebody.

Nobody ever gives real help from outside the world. A reply with a sum, code, numbered steps,
a recipe, a web address or a school fact in it is thrown away, and so is one the provider
would not write; the game then uses its hand-written line, and the model stays on.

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

With several keys, each request uses the next one in the list. When a key fails, the next
one is tried at once, and when a key has said nothing for two seconds, another is asked as
well and the first answer is used: up to three keys a request, inside a five-second limit. A key the provider refuses sits out for six
hours, one that gets "too many requests" for a minute, and one that does not answer, cannot
be reached or gets a provider error for thirty seconds. When every key fails, the game uses
its hand-written line. Take refused keys out of the list: every new copy of the function has
to find them again, and the player waits while it does. On your own computer the keys and the address can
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
