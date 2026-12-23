// The Chief briefs the detective before the suspect picks up. It is spoken by Twilio in a
// different voice from the suspect's. The files come straight from the story's clues,
// so the briefing can never disagree with the game.
import type { CallerRecord, Story } from "../types.ts";

const ORDINALS = ["One", "Two", "Three", "Four", "Five"];
const NUMBERS = ["zero", "one", "two", "three", "four", "five"];

export function briefingFor(
  story: Story,
  record: Pick<CallerRecord, "calls">,
  solved = 0,
  total = 1,
): string {
  const opening =
    record.calls > 0
      ? "Detective, the Chief again. You have closed " +
        solved +
        " of " +
        total +
        " cases. Here is a new one."
      : "Detective, this is the Chief.";

  const files = story.clues.map(function (clue, index) {
    return ORDINALS[index] + ": " + clue.briefing;
  });
  return [
    opening,
    story.briefing.intro,
    story.briefing.suspect,
    "You have " + NUMBERS[story.clues.length] + " files on your desk.",
  ]
    .concat(files)
    .concat([
      "Press " +
        story.suspect.name +
        " with them, and listen closely: liars slip. Be quick, I am keeping score. Connecting you now.",
    ])
    .join(" ");
}
