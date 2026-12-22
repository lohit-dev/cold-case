// Text-only test mode: talk to the suspect in the terminal. No Twilio, no phone minutes.
//   bun run chat --list                      list the stories
//   bun run chat                             the first story
//   bun run chat gull-point                  a story by id (or by its number)
//   bun run chat gull-point will wool        start with those files already shown
import readline from "node:readline";
import { createConversation, takeTurn } from "../ai/conversation.ts";
import { briefingFor } from "../case/briefing.ts";
import { getStories } from "../case/library.ts";
import { outroFor } from "../case/outro.ts";
import { summarize } from "../game/ending.ts";
import { createGameState } from "../game/state.ts";
import type { Story } from "../types.ts";

const stories = getStories();
const args = process.argv.slice(2);

if (args[0] === "--list") {
  for (const [index, story] of stories.entries()) {
    console.log(index + 1 + ". " + story.id + ": " + story.title);
  }
  process.exit(0);
}

function chooseStory(): Story {
  const first = args[0] ?? "";
  const byId = stories.find(function (story) {
    return story.id === first;
  });
  if (byId) return byId;
  const byNumber = stories[Number(first) - 1];
  if (byNumber) return byNumber;
  return stories[0];
}

const story = chooseStory();
const evidence = args.slice(1);
const game = createGameState(story, evidence);
const openingLine = story.suspect.opening;
const convo = createConversation(game, openingLine);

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
console.log(
  "Evidence you can claim to hold: " +
    story.clues
      .map(function (clue) {
        return clue.id;
      })
      .join(", ") +
    "\n",
);
console.log("Chief: " + briefingFor(story, { calls: 0 }) + "\n");
console.log(story.suspect.name + ": " + openingLine + "\n");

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

    process.stdout.write(story.suspect.name + ": ");
    try {
      const result = await takeTurn(convo, text, function (token) {
        process.stdout.write(token);
      });
      process.stdout.write("\n\n");
      if (result.ended) {
        console.log(
          "Chief: " + outroFor(story, summarize(convo.game, "ended")) + "\n",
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
