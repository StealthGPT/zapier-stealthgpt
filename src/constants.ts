export const BASE_URL = 'https://www.stealthgpt.ai';

export const ENDPOINTS = {
  balance: '/api/stealthify/balance',
  agentRuns: '/api/stealthify/agent/runs',
  agentRun: (runId: string) =>
    `/api/stealthify/agent/runs/${encodeURIComponent(runId)}`,
  humanizeRuns: '/api/stealthify/runs',
  humanizeRun: (runId: string) =>
    `/api/stealthify/runs/${encodeURIComponent(runId)}`,
} as const;

export const WEBHOOK_HEADER = {
  signature: 'x-stealthgpt-signature',
  timestamp: 'x-stealthgpt-timestamp',
  runId: 'x-stealthgpt-run-id',
  event: 'x-stealthgpt-event',
} as const;

// StealthGPT recommends rejecting signed callbacks older than 5 minutes.
export const WEBHOOK_TOLERANCE_SECONDS = 5 * 60;

// StealthGPT requires the signing secret to be 16-255 characters.
export const WEBHOOK_SECRET_BYTES = 24;
