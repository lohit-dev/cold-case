// Text-only test mode: talk to Marta in the terminal. No Twilio, no phone minutes.
// Usage: npm run chat            (fresh case)
//        npm run chat camera ledger   (start with those clues already shown)
import "dotenv/config";
import readline from "node:readline";
import { createSession, takeTurn } from "./brain.js";
import { CLUES, greetingFor } from "./case.js";

const evidence = process.argv.slice(2).filter(function (id) {
  return CLUES[id] !== undefined;
});
const record = { calls: 1, evidence: evidence, solved: false };
const session = createSession(record);

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

console.log("Type what the detective says. /state shows the game state, /quit exits.\n");
console.log("Marta: " + greetingFor({ calls: 0, solved: false }) + "\n");

function ask() {
  rl.question("You: ", async function (line) {
    const text = line.trim();
    if (text === "/quit") return rl.close();
    if (text === "/state") {
      console.log(session.state);
      return ask();
    }
    if (text === "") return ask();

    process.stdout.write("Marta: ");
    try {
      const result = await takeTurn(session, text, function (token) {
        process.stdout.write(token);
      });
      process.stdout.write("\n\n");
      if (result.ended) {
        console.log("[Marta hung up]");
        return rl.close();
      }
    } catch (err) {
      console.log("\n[error] " + err.message + "\n");
    }
    ask();
  });
}

ask();
