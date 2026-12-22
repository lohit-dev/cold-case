// Small lookups on a story.
import type { Clue, Slip, Story } from "../types.ts";

export function findClue(story: Story, id: unknown): Clue | undefined {
  return story.clues.find(function (clue) {
    return clue.id === id;
  });
}

export function findSlip(story: Story, id: unknown): Slip | undefined {
  return story.slips.find(function (slip) {
    return slip.id === id;
  });
}
