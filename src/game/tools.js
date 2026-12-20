// What happens in the game when Marta calls a tool.
// Each handler changes the state and returns a note telling Marta how to react.
import { CLUES } from "../case/clues.js";
import { FINAL_STAGE, MAX_ABUSE, stageFor } from "./state.js";

function presentEvidence(game, args) {
  const id = args && args.clue_id;
  const clue = CLUES[id];
  if (!clue) return { output: "Marta knows of no such evidence.", end: false };
  if (game.evidence.includes(id)) {
    return { output: "The caller already showed you this. Snap at them for repeating themselves.", end: false };
  }

  game.evidence.push(id);
  game.stage = stageFor(game.evidence);
  game.solved = game.stage === FINAL_STAGE;
  return { output: clue.reaction, end: false };
}

function reportAbuse(game) {
  game.abuse += 1;
  if (game.abuse < MAX_ABUSE) {
    return { output: "Warn the caller coldly that you will hang up if this continues.", end: false };
  }
  return { output: "You have had enough. Say one cold goodbye, then call end_call.", end: false };
}

function endCall() {
  return { output: "The call is ending.", end: true };
}

const HANDLERS = {
  present_evidence: presentEvidence,
  caller_was_abusive: reportAbuse,
  end_call: endCall,
};

export function applyTool(game, name, args) {
  const handler = HANDLERS[name];
  if (!handler) return { output: "Unknown tool.", end: false };
  return handler(game, args);
}
