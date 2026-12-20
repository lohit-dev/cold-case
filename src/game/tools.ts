// What happens in the game when Marta calls a tool.
// Each handler changes the state and returns a note telling Marta how to react.
import { CLUES } from "../case/clues.ts";
import { FINAL_STAGE, MAX_ABUSE, stageFor } from "./state.ts";
import { isClueId, type GameState, type ToolResult } from "../types.ts";

function presentEvidence(game: GameState, args: unknown): ToolResult {
  const id =
    typeof args === "object" && args !== null && "clue_id" in args
      ? args.clue_id
      : undefined;
  if (!isClueId(id))
    return { output: "Marta knows of no such evidence.", end: false };
  const clue = CLUES[id];
  if (game.evidence.includes(id)) {
    return {
      output:
        "The caller already showed you this. Snap at them for repeating themselves.",
      end: false,
    };
  }

  game.evidence.push(id);
  game.stage = stageFor(game.evidence);
  game.solved = game.stage === FINAL_STAGE;
  return { output: clue.reaction, end: false };
}

function reportAbuse(game: GameState): ToolResult {
  game.abuse += 1;
  if (game.abuse < MAX_ABUSE) {
    return {
      output: "Warn the caller coldly that you will hang up if this continues.",
      end: false,
    };
  }
  return {
    output: "You have had enough. Say one cold goodbye, then call end_call.",
    end: false,
  };
}

function endCall(): ToolResult {
  return { output: "The call is ending.", end: true };
}

const HANDLERS: Record<string, (game: GameState, args: unknown) => ToolResult> =
  {
    present_evidence: presentEvidence,
    caller_was_abusive: reportAbuse,
    end_call: endCall,
  };

export function applyTool(
  game: GameState,
  name: string,
  args: unknown,
): ToolResult {
  const handler = HANDLERS[name];
  if (!handler) return { output: "Unknown tool.", end: false };
  return handler(game, args);
}
