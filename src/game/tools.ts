// What happens in the game when the suspect calls a tool.
// Each handler changes the state and returns a note telling her how to react.
import { findClue } from "../case/story.ts";
import { catchSlip } from "./slips.ts";
import { MAX_ABUSE, stageFor } from "./state.ts";
import type { GameState, ToolResult } from "../types.ts";

function presentEvidence(game: GameState, args: unknown): ToolResult {
  const id =
    typeof args === "object" && args !== null && "clue_id" in args
      ? args.clue_id
      : undefined;
  const clue = findClue(game.story, id);
  if (!clue) return { output: "You know of no such evidence.", end: false };
  if (game.evidence.includes(clue.id)) {
    return {
      output:
        "The caller already showed you this. Snap at them for repeating themselves.",
      end: false,
    };
  }

  game.evidence.push(clue.id);
  game.stage = stageFor(game.evidence);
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
    catch_slip: catchSlip,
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
