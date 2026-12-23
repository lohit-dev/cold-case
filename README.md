# Cold Case

A detective story you play over a real phone call. You are the detective, a suspect picks up in the middle of the night, and you have to make them talk.

Built with Twilio Conversation Relay and Google Gemini for the Twilio Voice AI Hackathon (Track 2: The Voice-First NPC).

## How it plays

Call the number and the Chief briefs you: who died, who the suspect is, and the three files on your desk. Then the suspect picks up, guarded and irritated. Talk to them like you would to anyone: ask, press, bluff. Each file you say you hold pushes them further (guarded, rattled, cornered, broken). Insult them three times and they hang up.

Two more things to know:

- **Liars slip.** Now and then a suspect lets something out that contradicts their story. Pounce on it ("how do you know the lamp was dead?") for 50 bonus points.
- **You do not know who did it.** In some stories the suspect did it, in others they are hiding something else and know who did.

Every call is a different story. Stories rotate round robin, so every caller is treated the same, and nobody gets the story they just played: if you fail, call again and you get a new suspect and new evidence.

| Story                   | Suspect         |
| ----------------------- | --------------- |
| The Pier Nine Case      | Marta Voss      |
| Gull Point Lighthouse   | Odette Marsh    |
| The Marlowe Opera House | Camille Ferrand |
| The Sundown Motel       | Pete Okafor     |
| The Orchid House        | Theo Lindqvist  |

## Endings and score

The Chief wraps up the case when the call ends, in words written for that story.

| Ending          | How you get it                                                                   |
| --------------- | -------------------------------------------------------------------------------- |
| **Solved**      | Show all three files. They confess, you get one follow-up, then the line closes. |
| **Hung up**     | Insult them three times.                                                         |
| **Walked away** | They end the call before you have proof.                                         |
| **Out of time** | The call hits its time cap.                                                      |

Score: 100 points per file, 50 per caught slip, plus 100 and a speed bonus (10 points for each question under 15) if you solve it, minus 50 for each insult. Solved with 520 points or more: Chief Inspector. 420 or more: Senior Detective. Otherwise Detective.

## Add a story

Stories are plain JSON files in `cases/`, played in file name order. Copy one, change it, and restart. The server checks every story at startup and tells you what is wrong. Each story needs three clues, two slips, a secret tied to one clue, the truth for the final stage, and an ending for each outcome. Spell out numbers, because everything is spoken aloud.

## How it works

- Twilio answers the call and runs speech-to-text, text-to-speech and interruption handling (Conversation Relay).
- `src/server/` handles Twilio's webhook and Conversation Relay WebSocket.
- `src/ai/` streams replies from Gemini and runs four tools: `present_evidence`, `catch_slip`, `caller_was_abusive`, `end_call`.
- The game state lives in code, not in the model. `src/case/` only adds the truth to the suspect's prompt at the final stage, and the code decides when a slip is due.
- `src/game/rotation.ts` and `assign.ts` hand out stories round robin. The pointer is kept in `data/rotation.json`.
- `src/memory/` keeps a small JSON record per phone number: calls, last story and results. It is written when a call starts and ends, never during a turn, to keep replies fast.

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

Caller memory and the story rotation are saved in `./data`, so they survive restarts. Run ngrok on your machine (`ngrok http 8080`) so Twilio can reach the container.

## Test without a phone

```bash
bun run chat --list             # list the stories
bun run chat gull-point         # talk to a suspect in the terminal
bun run chat gull-point will    # start with that file already shown
bun test                        # all tests, no Gemini or Twilio needed
```

## Formatting

Prettier formats the project. Run `bun run format` to format supported files or
`bun run format:check` to check them. Husky runs `lint-staged` before each
commit, formatting staged JavaScript, JSON, Markdown, YAML, CSS, and HTML files.

## Safety for a public demo

Calls are capped at six minutes (`MAX_CALL_MS`) and at eight at once (`MAX_CONCURRENT_CALLS`), and there are no secrets in the repo: keys live in `.env`.

## License

MIT
