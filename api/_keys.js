// Several keys can share the work: ALIBABA_API_KEY holds one key, or a list of them separated
// by "|" (commas, spaces and line breaks work too). Nothing here prints a key; everywhere
// else a key is known only by its place in the list.

// The list, without blanks, quotes or repeats, and without the "NAME=" in front when a whole
// line of an env file was pasted. Anything that could not be sent in a header is left out.
export function parseKeys(raw) {
  const found = String(raw || '')
    .replace(/^\s*[A-Z_]+\s*=/, '')
    .split(/[\s|,;"']+/)
    .filter((k) => /^[\x21-\x7e]+$/.test(k));
  return [...new Set(found)];
}

// Whose turn it is. Keys are used one after the other, starting anywhere, so that separate
// copies of the function do not all lean on the first one. A refused key sits out for a while.
export function createKeyRing(keys, { now = Date.now, rng = Math.random } = {}) {
  const restsUntil = keys.map(() => 0);
  let turn = Math.floor(rng() * keys.length);
  return {
    // The place of the next key to use, or -1 when this request has no other key to try.
    // `tried` holds the places it has used already. When every key is sitting out, a request
    // still gets one try, with the key that is due back first: a single key is always tried.
    next(tried) {
      const t = now();
      for (let n = 0; n < keys.length; n++) {
        const i = (turn + n) % keys.length;
        if (restsUntil[i] <= t && !tried.has(i)) {
          turn = (i + 1) % keys.length;
          return i;
        }
      }
      return tried.size ? -1 : restsUntil.indexOf(Math.min(...restsUntil));
    },
    rest(i, ms) {
      restsUntil[i] = now() + ms;
    },
  };
}

// How long a key sits out after this answer; 0 when the key is not to blame (the request
// itself was refused), so another key would not help. A provider in trouble (5xx) may be
// trouble for this key only, so it sits out briefly and the next one is tried.
export function restAfter(status, code, { keyBusyMs, keyRefusedMs, keyDownMs }) {
  if (status === 429) return keyBusyMs;
  if ([401, 402, 403, 404].includes(status) || code === 'Arrearage') return keyRefusedMs;
  if (status >= 500) return keyDownMs;
  return 0;
}
