import { test, expect } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { briefingFor } from "../src/case/briefing.ts";
import { loadStories, validateStory } from "../src/case/library.ts";
import { buildSystemPrompt } from "../src/case/prompt.ts";
import { createGameState } from "../src/game/state.ts";
import { clueIds, stories, story, useTempFiles } from "./helpers.ts";

function hasDigit(text: string): boolean {
  for (const char of text) if (char >= "0" && char <= "9") return true;
  return false;
}

function spokenText(s: ReturnType<typeof story>): string[] {
  return [
    s.briefing.intro,
    s.briefing.suspect,
    s.suspect.opening,
    ...s.suspect.persona,
    ...s.suspect.guarded,
    ...s.suspect.rattled,
    ...s.suspect.cornered,
    ...s.suspect.broken,
    ...s.clues.flatMap(function (c) {
      return [c.briefing, c.reaction, c.label];
    }),
    ...s.slips.flatMap(function (sl) {
      return [sl.tell, sl.caught];
    }),
    ...Object.values(s.endings),
  ];
}

test("there are at least five stories, and every one is valid", function () {
  expect(stories().length).toBeGreaterThanOrEqual(5);
});

test("the stories mix guilty and innocent suspects, so the player cannot guess", function () {
  const guilty = stories().filter(function (s) {
    return s.killer === s.suspect.name;
  });
  expect(guilty.length).toBeGreaterThanOrEqual(2);
  expect(guilty.length).toBeLessThan(stories().length - 1);
});

test("story ids and suspects are unique", function () {
  const ids = stories().map(function (s) {
    return s.id;
  });
  expect(new Set(ids).size).toBe(ids.length);
  const suspects = stories().map(function (s) {
    return s.suspect.name;
  });
  expect(new Set(suspects).size).toBe(suspects.length);
});

test("nothing that is spoken aloud contains digits", function () {
  for (const s of stories())
    for (const line of spokenText(s)) {
      expect(hasDigit(line)).toBe(false);
    }
});

test("the briefing is short enough to listen to", function () {
  for (const s of stories()) {
    const words = briefingFor(s, { calls: 0 }).split(" ").length;
    expect(words).toBeLessThan(180);
  }
});

test("the briefing lists every file and says to listen for slips", function () {
  for (const s of stories()) {
    const text = briefingFor(s, { calls: 0 });
    for (const clue of s.clues) expect(text).toContain(clue.briefing);
    expect(text).toContain("liars slip");
    expect(text).toContain("keeping score");
  }
});

test("Pier Nine explains who Daniel is and that the camera footage is ambiguous", function () {
  const text = briefingFor(story("pier-nine"), { calls: 0 });
  expect(text).toContain("Daniel Crane, Edmund's nephew");
  expect(text).toContain("It might be her. It might not.");
});

test("a returning caller hears how many cases they closed", function () {
  const text = briefingFor(story("gull-point"), { calls: 2 }, 1, 5);
  expect(text).toContain("closed 1 of 5 cases");
  expect(text).toContain("Odette Marsh");
});

test("the early stages never leak the truth, the killer or a slip", function () {
  for (const s of stories()) {
    const clues = clueIds(s);
    for (let shown = 0; shown <= 2; shown += 1) {
      const prompt = buildSystemPrompt(
        createGameState(s, clues.slice(0, shown)),
      );
      for (const line of s.suspect.broken.slice(1))
        expect(prompt).not.toContain(line);
      for (const slip of s.slips) {
        expect(prompt).not.toContain(slip.tell);
        expect(prompt).not.toContain(slip.caught);
      }
      if (s.killer !== s.suspect.name && shown === 0)
        expect(prompt).not.toContain(s.killer);
    }
  }
});

test("the final stage tells the truth in every story", function () {
  for (const s of stories()) {
    const prompt = buildSystemPrompt(createGameState(s, clueIds(s)));
    expect(prompt).toContain(s.killer);
    expect(prompt).toContain("THE TRUTH");
  }
});

test("no clue reaction hands over the confession, the stage decides that", function () {
  for (const s of stories())
    for (const clue of s.clues) {
      expect(clue.reaction).toContain("current stage");
      expect(clue.reaction).not.toContain("truth");
    }
});

function good(): Record<string, unknown> {
  return JSON.parse(
    fs.readFileSync(
      path.join(import.meta.dir, "..", "cases", "01-pier-nine.json"),
      "utf8",
    ),
  ) as Record<string, unknown>;
}

test("the validator accepts a good story", function () {
  expect(validateStory(good(), "x.json").id).toBe("pier-nine");
});

test("the validator rejects broken stories with a clear message", function () {
  const noClues = good();
  noClues.clues = [];
  expect(function () {
    validateStory(noClues, "x.json");
  }).toThrow("x.json.clues");

  const badSecret = good();
  (badSecret.suspect as { secret: { clue: string } }).secret.clue = "nope";
  expect(function () {
    validateStory(badSecret, "x.json");
  }).toThrow("secret.clue");

  const noEnding = good();
  delete (noEnding.endings as Record<string, unknown>).hung_up;
  expect(function () {
    validateStory(noEnding, "x.json");
  }).toThrow("endings.hung_up");

  const dupSlip = good();
  const slips = dupSlip.slips as { id: string }[];
  slips[1].id = slips[0].id;
  expect(function () {
    validateStory(dupSlip, "x.json");
  }).toThrow("twice");

  expect(function () {
    validateStory("nope", "x.json");
  }).toThrow("must be an object");
});

test("the loader reads files in name order and rejects bad folders", function () {
  const dir = useTempFiles();
  const cases = path.join(dir, "cases");
  fs.mkdirSync(cases);
  const a = good();
  const b = { ...good(), id: "second" };
  fs.writeFileSync(path.join(cases, "2-b.json"), JSON.stringify(b));
  fs.writeFileSync(path.join(cases, "1-a.json"), JSON.stringify(a));
  fs.writeFileSync(path.join(cases, "notes.txt"), "ignored");
  expect(
    loadStories(cases).map(function (s) {
      return s.id;
    }),
  ).toEqual(["pier-nine", "second"]);

  fs.writeFileSync(path.join(cases, "3-c.json"), "{broken");
  expect(function () {
    loadStories(cases);
  }).toThrow("3-c.json");

  expect(function () {
    loadStories(path.join(dir, "missing"));
  }).toThrow("not found");

  const empty = path.join(dir, "empty");
  fs.mkdirSync(empty);
  expect(function () {
    loadStories(empty);
  }).toThrow("No stories");

  const dups = path.join(dir, "dups");
  fs.mkdirSync(dups);
  fs.writeFileSync(path.join(dups, "1.json"), JSON.stringify(a));
  fs.writeFileSync(path.join(dups, "2.json"), JSON.stringify(a));
  expect(function () {
    loadStories(dups);
  }).toThrow("twice");
});

test("every slip has cue words that really appear in what she is told to say", function () {
  for (const s of stories())
    for (const slip of s.slips) {
      const tell = slip.tell.toLowerCase();
      expect(
        slip.cues.some(function (cue) {
          return tell.includes(cue.toLowerCase());
        }),
      ).toBe(true);
    }
});

test("the Chief speaks as himself", function () {
  for (const s of stories()) {
    expect(briefingFor(s, { calls: 0 })).not.toContain("The Chief wants");
  }
});

test("the validator rejects a slip with no cue words", function () {
  const bad = good();
  (bad.slips as { cues: string[] }[])[0].cues = [];
  expect(function () {
    validateStory(bad, "x.json");
  }).toThrow("cues");
});
