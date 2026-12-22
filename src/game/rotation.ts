// Round robin: every new call gets the next story in line, so every caller is treated the same.
// A caller never gets the story they just had, so a failed case is not replayed.
import fs from "node:fs";
import path from "node:path";
import { config } from "../config.ts";
import type { Rotation, Story } from "../types.ts";

// Picks the next story and moves the pointer. lastCaseId is the story this caller had last.
export function pickCase(
  stories: Story[],
  rotation: Rotation,
  lastCaseId?: string,
): Story {
  const count = stories.length;
  let index = rotation.next % count;
  if (count > 1 && stories[index].id === lastCaseId)
    index = (index + 1) % count;
  rotation.next = (index + 1) % count;
  return stories[index];
}

export function loadRotation(): Rotation {
  try {
    const raw: unknown = JSON.parse(
      fs.readFileSync(config.rotationFile, "utf8"),
    );
    if (typeof raw === "object" && raw !== null && "next" in raw) {
      const next = Number(raw.next);
      if (Number.isInteger(next) && next >= 0) return { next };
    }
  } catch {
    // no file yet, or a broken one: start from the first story
  }
  return { next: 0 };
}

export function saveRotation(rotation: Rotation): void {
  fs.mkdirSync(path.dirname(config.rotationFile), { recursive: true });
  fs.writeFileSync(config.rotationFile, JSON.stringify(rotation));
}
