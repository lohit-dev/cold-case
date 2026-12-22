// Caller memory: one record per phone number, kept in a small JSON file.
// It is read when a call is set up and written when the call starts and ends, never during a turn.
import fs from "node:fs";
import path from "node:path";
import { config } from "../config.ts";
import type { CallerRecord, CaseResult } from "../types.ts";

function blankRecord(): CallerRecord {
  return { calls: 0, results: [] };
}

function readAll(): Record<string, unknown> {
  const file = config.memoryFile;
  if (!fs.existsSync(file)) return {};
  try {
    const raw: unknown = JSON.parse(fs.readFileSync(file, "utf8"));
    if (typeof raw === "object" && raw !== null && !Array.isArray(raw))
      return raw as Record<string, unknown>;
  } catch (err) {
    console.warn(
      "Could not read memory file, starting fresh:",
      err instanceof Error ? err.message : err,
    );
  }
  return {};
}

// Older memory files only held one case, so anything missing gets a safe default.
function toRecord(raw: unknown): CallerRecord {
  if (typeof raw !== "object" || raw === null) return blankRecord();
  const data = raw as Record<string, unknown>;
  return {
    calls: Number(data.calls) || 0,
    lastCaseId:
      typeof data.lastCaseId === "string" ? data.lastCaseId : undefined,
    results: Array.isArray(data.results) ? (data.results as CaseResult[]) : [],
    lastCall: typeof data.lastCall === "string" ? data.lastCall : undefined,
  };
}

export function loadRecord(phone: string): CallerRecord {
  return toRecord(readAll()[phone]);
}

export function saveRecord(phone: string, record: CallerRecord): void {
  const all = readAll();
  all[phone] = { ...record, lastCall: new Date().toISOString() };
  fs.mkdirSync(path.dirname(config.memoryFile), { recursive: true });
  fs.writeFileSync(config.memoryFile, JSON.stringify(all, null, 2));
}

// How many different cases this caller has solved.
export function solvedCount(record: CallerRecord): number {
  const solved = new Set<string>();
  for (const result of record.results)
    if (result.outcome === "solved") solved.add(result.caseId);
  return solved.size;
}
