# Cold Case

A detective story you play over a real phone call. You are the detective. Marta Voss, bookkeeper of Crane Ferry Line, was the last person to see her boss alive, and she is lying about where she was that night.

Built with Twilio Conversation Relay and Google Gemini for the Twilio Voice AI Hackathon (Track 2: The Voice-First NPC).

## How it plays

You are the detective. Call the number and the Chief briefs you first: Edmund Crane, owner of Crane Ferry Line, was found dead at the end of Pier Nine, and his bookkeeper Marta Voss swears she was home all night. Then Marta picks up, guarded and irritated.

You hold three files, and the Chief tells you what is in them:

1. **Harbor camera footage** of a yellow umbrella at Pier Nine at nine forty
2. **Edmund's duplicate ledger** with years of small withdrawals in her handwriting
3. **Phone records** showing she called Edmund's nephew, Daniel Crane, at ten oh five that night

Talk to her like you would to anyone. Ask questions, press her, bluff. She gives ground when you tell her you hold one of the files, and each one pushes her further: guarded, rattled, cornered, broken. Insult her three times and she hangs up. Call back and she remembers you and what you have already shown her.

## Endings and score

The Chief wraps up the case when the call ends, and what he says depends on how it went.

| Ending          | How you get it                                                                                                            |
| --------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **Solved**      | Show all three files. Marta confesses, you get one follow-up question, then the line closes and Daniel Crane is arrested. |
| **Hung up**     | Insult her three times. She calls her solicitor and the case goes cold.                                                   |
| **Walked away** | She ends the call before you have proof. Daniel Crane walks free.                                                         |
| **Out of time** | The call hits its time cap. The trail goes cold.                                                                          |

Score: 100 points per file you show, plus 100 and a speed bonus (10 points for each question under 15) if you solve it, minus 50 for each insult. Solve it in at most 8 questions for Chief Inspector, in at most 12 for Senior Detective, otherwise Detective.

## How it works

- Twilio answers the call and runs speech-to-text, text-to-speech and interruption handling (Conversation Relay).
- `src/server/` handles Twilio's webhook and Conversation Relay WebSocket.
- `src/ai/` streams replies from Gemini and runs three tools: `present_evidence`, `caller_was_abusive`, `end_call`.
- The game state lives in code, not in the model. `src/case/` only adds the truth to Marta's prompt at the final stage, so she cannot leak what she has not been told.
- `src/memory/` keeps a small JSON record per phone number, which is how she remembers returning callers.

## Project structure

`src/index.ts` starts the server; `src/config.ts` reads environment settings. The `src/case/`, `src/game/`, `src/ai/`, `src/memory/`, and `src/server/` directories contain the story, game rules, Gemini integration, caller memory, and HTTP/WebSocket handling. `src/cli/chat.ts` provides text-only play, and `test/` contains tests that do not call Gemini.

## Run it

Needs [Bun](https://bun.sh), a Twilio account with a voice number (Conversation Relay needs a paid or promo-upgraded account), a Gemini API key and ngrok. Bun loads `.env` by itself.

```bash
bun install
cp .env.example .env     # add GOOGLE_API_KEY, then PUBLIC_HOST after the next step
ngrok http 8080          # copy the host (without https://) into PUBLIC_HOST
bun start
```

In the Twilio console set your number's "A call comes in" webhook to `https://YOUR-HOST/twiml` (HTTP POST), then call it.

## Run it with Docker

```bash
cp .env.example .env     # fill in GOOGLE_API_KEY and PUBLIC_HOST
docker compose up --build
```

Caller memory is saved in `./data`, so it survives restarts. Run ngrok on your machine (`ngrok http 8080`) so Twilio can reach the container.

## Test without a phone

```bash
bun run chat                  # talk to Marta in the terminal
bun run chat camera ledger    # start with those clues already shown
bun test                      # game-state tests
```

## Formatting

Prettier formats the project. Run `bun run format` to format supported files or
`bun run format:check` to check them. Husky runs `lint-staged` before each
commit, formatting staged JavaScript, JSON, Markdown, YAML, CSS, and HTML files.

## Safety for a public demo

Calls are capped at six minutes (`MAX_CALL_MS`), and there are no secrets in the repo: keys live in `.env`.

## License

MIT
