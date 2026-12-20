# Cold Case Line

A detective story you play over a real phone call. You are the detective. Marta Voss, bookkeeper of Crane Ferry Line, was the last person to see her boss alive, and she is lying about where she was that night.

Built with Twilio Conversation Relay and Google Gemini for the Twilio Voice AI Hackathon (Track 2: The Voice-First NPC).

## How it plays

Call the number. Marta answers, guarded and irritated. Press her with evidence and she cracks. There are three pieces to find and present:

1. The harbor camera footage
2. The duplicate ledger
3. The phone records

Each one pushes her further: guarded, rattled, cornered, broken. Insult her three times and she hangs up. Call back and she remembers you and what you have already shown her.

## How it works

- Twilio answers the call and runs speech-to-text, text-to-speech and interruption handling (Conversation Relay).
- `server.js` is a Fastify WebSocket server that exchanges text with Twilio.
- `brain.js` streams replies from Gemini and runs three tools: `present_evidence`, `caller_was_abusive`, `end_call`.
- The game state lives in code, not in the model. `case.js` only adds the truth to Marta's prompt at the final stage, so she cannot leak what she has not been told.
- `memory.js` keeps a small JSON record per phone number, which is how she remembers returning callers.

## Run it

Needs [Bun](https://bun.sh), a Twilio account with a voice number (Conversation Relay needs a paid or promo-upgraded account), a Gemini API key and ngrok. Bun loads `.env` by itself.

```bash
bun install
cp .env.example .env     # add GOOGLE_API_KEY, then NGROK_URL after the next step
ngrok http 8080          # copy the host into NGROK_URL
bun start
```

In the Twilio console set your number's "A call comes in" webhook to `https://YOUR-HOST/twiml` (HTTP POST), then call it.

## Run it with Docker

```bash
cp .env.example .env     # fill in GOOGLE_API_KEY and NGROK_URL
docker compose up --build
```

Caller memory is saved in `./data`, so it survives restarts. Run ngrok on your machine (`ngrok http 8080`) so Twilio can reach the container.

## Test without a phone

```bash
bun run chat                  # talk to Marta in the terminal
bun run chat camera ledger    # start with those clues already shown
bun test                      # game-state tests
```

## Safety for a public demo

Calls are capped at six minutes (`MAX_CALL_MS`), and there are no secrets in the repo: keys live in `.env`.

## License

MIT
