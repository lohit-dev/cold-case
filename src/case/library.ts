// Loads the stories from cases/*.json and checks them, so a typo in a story
// stops the server at startup instead of breaking a live call.
import fs from "node:fs";
import path from "node:path";
import { config } from "../config.ts";
import type { Clue, Outcome, Slip, Story, Suspect } from "../types.ts";

export const CLUES_PER_STORY = 3;
export const SLIPS_PER_STORY = 2;
const OUTCOME_KEYS: Outcome[] = [
  "solved",
  "hung_up",
  "walked_away",
  "timed_out",
];

type Obj = Record<string, unknown>;

function fail(where: string, problem: string): never {
  throw new Error(where + ": " + problem);
}

function obj(value: unknown, where: string): Obj {
  if (typeof value !== "object" || value === null || Array.isArray(value))
    fail(where, "must be an object");
  return value as Obj;
}

function text(parent: Obj, key: string, where: string): string {
  const value = parent[key];
  if (typeof value !== "string" || value.trim() === "")
    fail(where + "." + key, "must be a non-empty string");
  return value as string;
}

function lines(parent: Obj, key: string, where: string): string[] {
  const value = parent[key];
  if (!Array.isArray(value) || value.length === 0)
    fail(where + "." + key, "must be a non-empty list of strings");
  for (const line of value as unknown[]) {
    if (typeof line !== "string" || line.trim() === "")
      fail(where + "." + key, "must only hold non-empty strings");
  }
  return value as string[];
}

function list(
  parent: Obj,
  key: string,
  where: string,
  size: number,
): unknown[] {
  const value = parent[key];
  if (!Array.isArray(value) || value.length !== size)
    fail(where + "." + key, "must hold exactly " + size + " entries");
  return value as unknown[];
}

function checkClue(raw: unknown, where: string): Clue {
  const clue = obj(raw, where);
  return {
    id: text(clue, "id", where),
    kind: text(clue, "kind", where),
    label: text(clue, "label", where),
    briefing: text(clue, "briefing", where),
    claim: text(clue, "claim", where),
    reaction: text(clue, "reaction", where),
  };
}

function checkSlip(raw: unknown, where: string): Slip {
  const slip = obj(raw, where);
  const fromTurn = slip.fromTurn;
  if (
    typeof fromTurn !== "number" ||
    !Number.isInteger(fromTurn) ||
    fromTurn < 1
  )
    fail(where + ".fromTurn", "must be a whole number, one or more");
  return {
    id: text(slip, "id", where),
    fromTurn: fromTurn as number,
    cues: lines(slip, "cues", where),
    tell: text(slip, "tell", where),
    caught: text(slip, "caught", where),
  };
}

function checkSuspect(raw: unknown, clueIds: string[], where: string): Suspect {
  const suspect = obj(raw, where);
  const voice = suspect.voice;
  if (voice !== null && typeof voice !== "string")
    fail(where + ".voice", "must be a string or null");
  const secret = obj(suspect.secret, where + ".secret");
  const secretClue = text(secret, "clue", where + ".secret");
  if (!clueIds.includes(secretClue))
    fail(where + ".secret.clue", "is not one of the clue ids");
  return {
    name: text(suspect, "name", where),
    voice: voice as string | null,
    opening: text(suspect, "opening", where),
    persona: lines(suspect, "persona", where),
    guarded: lines(suspect, "guarded", where),
    rattled: lines(suspect, "rattled", where),
    cornered: lines(suspect, "cornered", where),
    secret: {
      clue: secretClue,
      admit: text(secret, "admit", where + ".secret"),
    },
    broken: lines(suspect, "broken", where),
  };
}

function uniqueIds(items: { id: string }[], where: string): void {
  const seen = new Set<string>();
  for (const item of items) {
    if (seen.has(item.id)) fail(where, "has the id '" + item.id + "' twice");
    seen.add(item.id);
  }
}

// Throws a readable error when a story is wrong. file is only used in the message.
export function validateStory(raw: unknown, file: string): Story {
  const story = obj(raw, file);
  const briefing = obj(story.briefing, file + ".briefing");
  const endings = obj(story.endings, file + ".endings");

  const clues = list(story, "clues", file, CLUES_PER_STORY).map(
    function (clue, index) {
      return checkClue(clue, file + ".clues[" + index + "]");
    },
  );
  const slips = list(story, "slips", file, SLIPS_PER_STORY).map(
    function (slip, index) {
      return checkSlip(slip, file + ".slips[" + index + "]");
    },
  );
  uniqueIds(clues, file + ".clues");
  uniqueIds(slips, file + ".slips");

  const clueIds = clues.map(function (clue) {
    return clue.id;
  });
  const checkedEndings = {} as Record<Outcome, string>;
  for (const key of OUTCOME_KEYS)
    checkedEndings[key] = text(endings, key, file + ".endings");

  return {
    id: text(story, "id", file),
    title: text(story, "title", file),
    briefing: {
      intro: text(briefing, "intro", file + ".briefing"),
      suspect: text(briefing, "suspect", file + ".briefing"),
    },
    suspect: checkSuspect(story.suspect, clueIds, file + ".suspect"),
    clues,
    slips,
    killer: text(story, "killer", file),
    endings: checkedEndings,
  };
}

// Every .json file in the folder is one story. File names decide the order,
// so the numbers in 01-pier-nine.json set the round robin order.
export function loadStories(dir: string): Story[] {
  if (!fs.existsSync(dir)) throw new Error("Stories folder not found: " + dir);
  const files = fs
    .readdirSync(dir)
    .filter(function (name) {
      return name.endsWith(".json");
    })
    .sort();
  if (files.length === 0) throw new Error("No stories (.json) in " + dir);

  const stories = files.map(function (name) {
    let raw: unknown;
    try {
      raw = JSON.parse(fs.readFileSync(path.join(dir, name), "utf8"));
    } catch (err) {
      fail(
        name,
        "is not valid JSON (" +
          (err instanceof Error ? err.message : String(err)) +
          ")",
      );
    }
    return validateStory(raw, name);
  });
  uniqueIds(stories, "stories");
  return stories;
}

let cache: { dir: string; stories: Story[] } | null = null;

export function getStories(): Story[] {
  const dir = config.casesDir;
  if (!cache || cache.dir !== dir) cache = { dir, stories: loadStories(dir) };
  return cache.stories;
}

export function getStory(id: unknown): Story | undefined {
  return getStories().find(function (story) {
    return story.id === id;
  });
}
