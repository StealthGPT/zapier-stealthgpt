import { ENDPOINTS } from '../constants.js';
import type { RunKind } from '../types.js';

/**
 * Best-effort detection of which async API a run id belongs to.
 *
 * Humanization run ids look like `stealthify-api-run:...`; agent run ids
 * carry an `agent` marker. When the id is ambiguous the caller should fall
 * back to probing both status endpoints.
 */
export function inferRunKind(runId: string): RunKind | 'unknown' {
  const id = runId.toLowerCase();
  if (id.includes('agent')) {
    return 'agent';
  }
  if (id.includes('stealthify-api-run') || id.includes('stealthify-run')) {
    return 'humanize';
  }
  return 'unknown';
}

export function statusPathFor(kind: RunKind, runId: string): string {
  return kind === 'agent'
    ? ENDPOINTS.agentRun(runId)
    : ENDPOINTS.humanizeRun(runId);
}
