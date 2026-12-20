// Caller memory: one record per phone number, kept in a small JSON file.
import fs from "node:fs";
import path from "node:path";

const FILE = process.env.MEMORY_FILE || "data/memory.json";

function readAll() {
  if (!fs.existsSync(FILE)) return {};
  try {
    return JSON.parse(fs.readFileSync(FILE, "utf8"));
  } catch (err) {
    console.warn("Could not read memory file, starting fresh:", err.message);
    return {};
  }
}

export function loadRecord(phone) {
  const all = readAll();
  return all[phone] || { calls: 0, evidence: [], solved: false };
}

export function saveRecord(phone, record) {
  const all = readAll();
  all[phone] = record;
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(all, null, 2));
}

export function toRecord(session) {
  return {
    calls: session.state.calls,
    evidence: session.state.evidence,
    solved: session.state.solved,
    lastCall: new Date().toISOString(),
  };
}
