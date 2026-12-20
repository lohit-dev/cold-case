import { test, expect } from "bun:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createGameState } from "../src/game/state.ts";
import { loadRecord, recordFromGame, saveRecord } from "../src/memory/store.ts";

function useTempMemoryFile() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cold-case-"));
  process.env.MEMORY_FILE = path.join(dir, "nested", "memory.json");
}

test("an unknown caller starts with a blank record", function () {
  useTempMemoryFile();
  expect(loadRecord("+15550001")).toEqual({
    calls: 0,
    evidence: [],
    solved: false,
  });
});

test("progress is saved and loaded per phone number", function () {
  useTempMemoryFile();
  const game = createGameState({
    calls: 1,
    evidence: ["camera"],
    solved: false,
  });
  saveRecord("+15550001", recordFromGame(game));

  expect(loadRecord("+15550001").evidence).toEqual(["camera"]);
  expect(loadRecord("+15550002").evidence).toEqual([]);
});

test("a corrupt memory file does not crash the call", function () {
  useTempMemoryFile();
  const memoryFile = process.env.MEMORY_FILE!;
  fs.mkdirSync(path.dirname(memoryFile), { recursive: true });
  fs.writeFileSync(memoryFile, "{not json");
  expect(loadRecord("+15550001").calls).toBe(0);
});
