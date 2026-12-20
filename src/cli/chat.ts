// Text-only test mode: talk to Marta in the terminal. No Twilio, no phone minutes.
//   bun run chat                  fresh case
//   bun run chat camera ledger    start with those clues already shown
import readline from "node:readline";
import { createConversation, takeTurn } from "../ai/conversation.ts";
import { briefingFor } from "../case/briefing.ts";
import { CLUE_IDS } from "../case/clues.ts";
import { greetingFor } from "../case/greeting.ts";
import { outroFor } from "../case/outro.ts";
import { summarize } from "../game/ending.ts";
import { createGameState } from "../game/state.ts";
import { isClueId, type ClueId } from "../types.ts";

const evidence = process.argv.slice(2).filter(function (id): id is ClueId {
  return isClueId(id);
});
const openingLine = greetingFor({ calls: 0, solved: false });
const convo = createConversation(
  createGameState({ calls: 1, evidence, solved: false }),
  openingLine,
);

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});
let closed = false;
rl.on("close", function () {
  closed = true;
});

console.log(
  "You are the detective. Talk normally. /state shows the game state, /quit exits.",
);
console.log("Evidence you can claim to hold: " + CLUE_IDS.join(", ") + "\n");
console.log("Chief: " + briefingFor({ calls: 0, solved: false }) + "\n");
console.log("Marta: " + openingLine + "\n");

function ask() {
  if (closed) return;
  rl.question("You: ", async function (line) {
    const text = line.trim();
    if (text === "/quit") return rl.close();
    if (text === "/state") {
      console.log(convo.game);
      return ask();
    }
    if (text === "") return ask();

    process.stdout.write("Marta: ");
    try {
      const result = await takeTurn(convo, text, function (token) {
        process.stdout.write(token);
      });
      process.stdout.write("\n\n");
      if (result.ended) {
        console.log(
          "Chief: " + outroFor(summarize(convo.game, "ended")) + "\n",
        );
        return rl.close();
      }
    } catch (err) {
      console.log(
        "\n[error] " +
          (err instanceof Error ? err.message : String(err)) +
          "\n",
      );
    }
    ask();
  });
}

ask();
