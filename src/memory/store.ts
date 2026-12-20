// Caller memory: one record per phone number, kept in a small JSON file.
import fs from "node:fs";
import path from "node:path";
import { config } from "../config.ts";
import type { CallerRecord, GameState } from "../types.ts";

function readAll(): Record<string, CallerRecord> {
  const file = config.memoryFile;
  if (!fs.existsSync(file)) return {};
  try {
    return JSON.parse(fs.readFileSync(file, "utf8")) as Record<
      string,
      CallerRecord
    >;
  } catch (err) {
    console.warn(
      "Could not read memory file, starting fresh:",
      err instanceof Error ? err.message : err,
    );
    return {};
  }
}

export function loadRecord(phone: string): CallerRecord {
  return readAll()[phone] || { calls: 0, evidence: [], solved: false };
}

export function saveRecord(phone: string, record: CallerRecord): void {
  const all = readAll();
  all[phone] = record;
  fs.mkdirSync(path.dirname(config.memoryFile), { recursive: true });
  fs.writeFileSync(config.memoryFile, JSON.stringify(all, null, 2));
}

export function recordFromGame(game: GameState): CallerRecord {
  return {
    calls: game.calls,
    evidence: game.evidence,
    solved: game.solved,
    lastCall: new Date().toISOString(),
  };
}
