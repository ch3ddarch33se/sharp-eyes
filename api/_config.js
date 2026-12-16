// The only place the dialogue provider is set.
//
// THE API KEY IS NOT HERE AND MUST NEVER BE. This repository is public. The key lives in a
// Vercel environment variable named ALIBABA_API_KEY (Project -> Settings -> Environment
// Variables) and is read only by the server function in api/chat.js. If the variable is
// missing, or the model below is the placeholder, the game uses its hand-written lines.
//
// A key only works at the address of the service that issued it. The address below is for
// ordinary pay-as-you-go Model Studio keys from the Singapore region. (Alibaba does not allow
// Token Plan or Coding Plan keys in the backend of an app: they are for coding tools only, and
// can be banned for it.) For keys from any other OpenAI-compatible service, set the environment
// variable ALIBABA_BASE_URL next to ALIBABA_API_KEY. A private address belongs there and not
// here, for the same reason as the key: everyone can read this file.

export const MODEL_PLACEHOLDER = 'PASTE_MODEL_ID_HERE';

export const AI = {
  enabled: true,

  // Used when ALIBABA_BASE_URL is not set. A key from another plan, region or service gets 401.
  baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',

  // A small, fast text model: DeepSeek, the one the keys are allowed to use. (They answer 403 to
  // any other.) Not a secret, so it may be written here; the optional environment variable
  // ALIBABA_MODEL overrides it without a new commit.
  model: 'qwen/deepseek-v4.1-flash-1214',

  keyEnv: 'ALIBABA_API_KEY', // the NAME of the environment variable that holds the key
  modelEnv: 'ALIBABA_MODEL',
  baseUrlEnv: 'ALIBABA_BASE_URL',

  // ALIBABA_API_KEY may hold several keys, separated by "|". They are used in turn. A key the
  // provider refuses sits out, and the next one is tried at once if there is still time.
  keyBusyMs: 60_000, // how long it sits out after "too many requests" (429)
  // And after any other refusal (wrong key, no access, unpaid account). Long, because each
  // return of a dead key costs a player time, and several at once would fail the request.
  keyRefusedMs: 6 * 60 * 60_000,
  // And after no answer, no connection or a provider error (5xx): short, it may pass.
  keyDownMs: 30_000,
  // One rule for moving on: another key is asked when this one is at fault, or has said nothing
  // for keyTryMs, up to keysPerRequest keys, while at least keyMinMs of timeoutMs is left. A slow
  // key is not cut off: whichever answers first is used.
  // Measured with the real keys: 0.9 to 2.5 s for a reply, now and then one that takes 4.
  keyTryMs: 2000,
  keyMinMs: 1200,
  keysPerRequest: 3,

  timeoutMs: 5000, // then the hand-written line is used
  maxTokens: 90, // fixed here; a request cannot ask for more
  temperature: 0.8,
  // Provider-specific options, sent as they are. This model thinks before it answers unless
  // told not to, which is slow, costs more and is not covered by maxTokens.
  extraBody: { enable_thinking: false },

  // What one request may carry.
  maxInputChars: 200, // what the player typed
  maxHistoryLines: 6, // earlier lines of this conversation
  maxHistoryChars: 300, // each
  maxBodyBytes: 4000,

  // Abuse limits. Classmates at school share one public address, so the per-address numbers
  // are generous enough for a class at once; the global numbers cap everyone
  // together. They slow abuse down; the hard ceiling on spending is set on the key itself,
  // in the provider's console.
  rateLimit: { perMinute: 60, perHour: 800, globalPerMinute: 120, globalPerHour: 1600 },
  maxCallsPerSession: 60, // per browser session, enforced by the game

  // Requests must come from the page this function is deployed with. Other sites that may
  // call it (full origins, e.g. 'https://example.com') go here.
  extraOrigins: [],
};
