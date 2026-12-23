// All settings come from environment variables. Bun loads .env automatically.
// Getters keep the values lazy, so tests and the text chat do not need every variable.

import path from "node:path";

function env(name: string, fallback: string): string {
  return process.env[name] || fallback;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(name + " is not set");
  return value;
}

// People paste "https://host/" into PUBLIC_HOST. Twilio needs the bare host.
export function normalizeHost(value: string): string {
  let host = value.trim();
  for (const scheme of ["https://", "http://", "wss://", "ws://"]) {
    if (host.toLowerCase().startsWith(scheme)) host = host.slice(scheme.length);
  }
  while (host.endsWith("/")) host = host.slice(0, -1);
  return host;
}

export const config = {
  get googleApiKey() {
    return requireEnv("GOOGLE_API_KEY");
  },
  // Public host Twilio can reach, without https:// (for example your ngrok host).
  get publicHost() {
    return normalizeHost(requireEnv("PUBLIC_HOST"));
  },
  get port() {
    return Number(env("PORT", "8080"));
  },
  get model() {
    return env("GEMINI_MODEL", "gemini-3.5-flash-lite");
  },
  // Voice of the Chief, who briefs the caller before Marta picks up.
  get narratorVoice() {
    return env("NARRATOR_VOICE", "Polly.Matthew-Neural");
  },
  get ttsProvider() {
    return env("TTS_PROVIDER", "ElevenLabs");
  },
  get ttsVoice() {
    return env("TTS_VOICE", "FGY2WhTYpPnrIDTdsKH5");
  },
  // Hard cap per call, so a public demo number cannot burn your credits.
  get maxCallMs() {
    return Number(env("MAX_CALL_MS", "360000"));
  },
  // Calls allowed at once, so strangers cannot run up the Gemini bill.
  get maxConcurrentCalls() {
    return Number(env("MAX_CONCURRENT_CALLS", "8"));
  },
  // Lets the suspect's last line finish before the line is closed.
  get endDelayMs() {
    return Number(env("END_DELAY_MS", "4000"));
  },
  get memoryFile() {
    return env("MEMORY_FILE", "data/memory.json");
  },
  // Which story the next caller gets (round robin), kept between restarts.
  get rotationFile() {
    return env("ROTATION_FILE", "data/rotation.json");
  },
  // The stories: one JSON file each.
  get casesDir() {
    return env("CASES_DIR", path.join(import.meta.dir, "..", "cases"));
  },
  // Optional: caps Gemini's thinking tokens for faster replies. Unset means the model default.
  get thinkingBudget(): number | undefined {
    const value = process.env.GEMINI_THINKING_BUDGET;
    if (value === undefined || value === "") return undefined;
    const budget = Number(value);
    return Number.isFinite(budget) ? budget : undefined;
  },
};
