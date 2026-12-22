import { test, expect } from "bun:test";
import fs from "node:fs";
import path from "node:path";
import { loadRecord, saveRecord, solvedCount } from "../src/memory/store.ts";
import { useTempFiles } from "./helpers.ts";

test("an unknown caller starts with a blank record", function () {
  useTempFiles();
  expect(loadRecord("+1")).toEqual({
    calls: 0,
    results: [],
    lastCaseId: undefined,
    lastCall: undefined,
  });
});

test("results are saved and loaded per phone number", function () {
  useTempFiles();
  const record = loadRecord("+1");
  record.calls = 1;
  record.lastCaseId = "pier-nine";
  record.results.push({
    caseId: "pier-nine",
    outcome: "solved",
    points: 400,
    rank: "Detective",
  });
  saveRecord("+1", record);

  expect(loadRecord("+1").results.length).toBe(1);
  expect(loadRecord("+1").lastCaseId).toBe("pier-nine");
  expect(loadRecord("+2").results).toEqual([]);
});

test("an old memory file from the single-case version still loads", function () {
  useTempFiles();
  const file = process.env.MEMORY_FILE!;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(
    file,
    JSON.stringify({ "+1": { calls: 3, evidence: ["camera"], solved: true } }),
  );
  expect(loadRecord("+1")).toMatchObject({ calls: 3, results: [] });
});

test("a corrupt memory file does not crash the call", function () {
  useTempFiles();
  fs.writeFileSync(process.env.MEMORY_FILE!, "{not json");
  expect(loadRecord("+1").calls).toBe(0);
});

test("solvedCount counts different cases once", function () {
  const result = function (caseId: string, outcome: "solved" | "hung_up") {
    return { caseId, outcome, points: 0, rank: "Rookie" as const };
  };
  expect(
    solvedCount({
      calls: 4,
      results: [
        result("a", "solved"),
        result("a", "solved"),
        result("b", "hung_up"),
        result("c", "solved"),
      ],
    }),
  ).toBe(2);
});
