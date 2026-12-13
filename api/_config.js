// The only place the dialogue provider is set.
//
// THE API KEY IS NOT HERE AND MUST NEVER BE. This repository is public. The key lives in a
// Vercel environment variable named ALIBABA_API_KEY (Project -> Settings -> Environment
// Variables) and is read only by the server function in api/chat.js. If the variable is
// missing, or the model below is still the placeholder, the game uses its hand-written lines.
//
// Any OpenAI-compatible provider can be swapped in by editing baseUrl and model.

export const MODEL_PLACEHOLDER = 'PASTE_MODEL_ID_HERE';

export const AI = {
  enabled: true,

  // Alibaba keys only work with the base URL of the same plan and region (a mismatch
  // returns 401 / 403). Confirm this on the key's console page.
  baseUrl: 'https://token-plan.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1',

  // A text model the plan supports. Not a secret, so it may be written here; the optional
  // environment variable ALIBABA_MODEL overrides it without a new commit.
  model: MODEL_PLACEHOLDER,

  keyEnv: 'ALIBABA_API_KEY', // the NAME of the environment variable that holds the key
  modelEnv: 'ALIBABA_MODEL',

  timeoutMs: 6000, // then the hand-written line is used
  maxTokens: 120, // fixed here; a request cannot ask for more
  temperature: 0.8,
  extraBody: {}, // provider-specific options, sent as they are

  // What one request may carry.
  maxInputChars: 200, // what the player typed
  maxHistoryLines: 6, // earlier lines of this conversation
  maxHistoryChars: 300, // each
  maxBodyBytes: 4000,

  // Abuse limits. Classmates at school share one public address, so the per-address numbers
  // are generous enough for several laptops at once; the global numbers cap everyone
  // together. They slow abuse down; the hard ceiling on spending is set on the key itself,
  // in the provider's console.
  rateLimit: { perMinute: 30, perHour: 400, globalPerMinute: 90, globalPerHour: 1200 },
  maxCallsPerSession: 60, // per browser session, enforced by the game

  // Requests must come from the page this function is deployed with. Other sites that may
  // call it (full origins, e.g. 'https://example.com') go here.
  extraOrigins: [],
};
