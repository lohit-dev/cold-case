// The Chief briefs the detective before Marta picks up. It is spoken by Twilio in a
// different voice from Marta's. The three files come straight from the clues, so the
// briefing can never disagree with the game.
import { CLUES, CLUE_IDS } from "./clues.ts";
import type { CallerRecord } from "../types.ts";

const ORDINALS = ["One", "Two", "Three"];

export function briefingFor(
  record: Pick<CallerRecord, "calls" | "solved">,
): string {
  if (record.solved)
    return "Detective, the Voss case is closed. But she is back on the line. Connecting you now.";
  if (record.calls > 0)
    return "Detective, Marta Voss again. Connecting you now.";

  const files = CLUE_IDS.map(function (id, index) {
    return ORDINALS[index] + ": " + CLUES[id].label + ".";
  });
  return [
    "Detective, this is the Chief.",
    "Edmund Crane, owner of Crane Ferry Line, was found dead at the end of Pier Nine after Thursday's storm.",
    "His bookkeeper, Marta Voss, says she was home all night. I do not believe her.",
    "You have three files on your desk.",
  ]
    .concat(files)
    .concat([
      "Press her with them and find out what really happened on that pier. Be quick, I am keeping score. Connecting you now.",
    ])
    .join(" ");
}
