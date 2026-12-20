// All settings come from environment variables. Bun loads .env automatically.
// Getters keep the values lazy, so tests and the text chat do not need every variable.

function env(name: string, fallback: string): string {
  return process.env[name] || fallback;
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(name + " is not set");
  return value;
}

export const config = {
  get googleApiKey() {
    return requireEnv("GOOGLE_API_KEY");
  },
  // Public host Twilio can reach, without https:// (for example your ngrok host).
  get publicHost() {
    return requireEnv("PUBLIC_HOST");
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
  // Lets Marta's last line finish before the line is closed.
  get endDelayMs() {
    return Number(env("END_DELAY_MS", "4000"));
  },
  get memoryFile() {
    return env("MEMORY_FILE", "data/memory.json");
  },
};
