// Caller memory: one record per phone number, kept in a small JSON file.
import fs from "node:fs";
import path from "node:path";
import { config } from "../config.js";

function readAll() {
  const file = config.memoryFile;
  if (!fs.existsSync(file)) return {};
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (err) {
    console.warn("Could not read memory file, starting fresh:", err.message);
    return {};
  }
}

export function loadRecord(phone) {
  return readAll()[phone] || { calls: 0, evidence: [], solved: false };
}

export function saveRecord(phone, record) {
  const all = readAll();
  all[phone] = record;
  fs.mkdirSync(path.dirname(config.memoryFile), { recursive: true });
  fs.writeFileSync(config.memoryFile, JSON.stringify(all, null, 2));
}

export function recordFromGame(game) {
  return {
    calls: game.calls,
    evidence: game.evidence,
    solved: game.solved,
    lastCall: new Date().toISOString(),
  };
}
