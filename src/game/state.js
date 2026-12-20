// Game state for one call. It lives in code, not in the model, so Marta cannot be talked past a stage.

const MAX_STAGE = 4;

export function stageFor(evidence) {
  return Math.min(MAX_STAGE, 1 + evidence.length);
}

// record is what we remember about this caller from earlier calls.
export function createGameState(record) {
  return {
    stage: stageFor(record.evidence),
    evidence: record.evidence.slice(),
    abuse: 0,
    solved: record.solved,
    calls: record.calls,
  };
}
