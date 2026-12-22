import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getStories } from "../src/case/library.ts";
import type { Story } from "../src/types.ts";

// Every test gets its own memory and rotation files.
export function useTempFiles(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cold-case-"));
  process.env.MEMORY_FILE = path.join(dir, "memory.json");
  process.env.ROTATION_FILE = path.join(dir, "rotation.json");
  process.env.PUBLIC_HOST = "test.example.com";
  return dir;
}

export function stories(): Story[] {
  return getStories();
}

export function story(id: string): Story {
  const found = stories().find(function (candidate) {
    return candidate.id === id;
  });
  if (!found) throw new Error("no story " + id);
  return found;
}

export function clueIds(s: Story): string[] {
  return s.clues.map(function (clue) {
    return clue.id;
  });
}
