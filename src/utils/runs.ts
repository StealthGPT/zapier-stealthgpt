import { randomBytes, randomUUID } from 'node:crypto';
import type { Bundle, ZObject } from 'zapier-platform-core';

import { BASE_URL, WEBHOOK_SECRET_BYTES } from '../constants.js';
import type {
  CreateOutputData,
  RunKind,
  TerminalRunPayload,
} from '../types.js';
import { statusPathFor } from './run-routing.js';
import { verifyCallbackFromBundle } from './webhook-signature.js';

const TERMINAL_STATUSES = new Set(['completed', 'failed', 'cancelled']);

export function generateWebhookSecret(): string {
  return randomBytes(WEBHOOK_SECRET_BYTES).toString('hex');
}

export function resolveIdempotencyKey(input: unknown): string {
  return typeof input === 'string' && input.length > 0 ? input : randomUUID();
}

/** Authenticated GET of a run's status (the trustworthy source of truth). */
export async function fetchRunStatus(
  z: ZObject,
  kind: RunKind,
  runId: string,
): Promise<TerminalRunPayload> {
  const response = await z.request<TerminalRunPayload>({
    url: `${BASE_URL}${statusPathFor(kind, runId)}`,
    method: 'GET',
  });
  return response.data;
}

function isTerminal(payload: TerminalRunPayload | undefined): boolean {
  return Boolean(payload?.status && TERMINAL_STATUSES.has(payload.status));
}

/**
 * Turns a resumed callback into a trustworthy terminal run object.
 *
 * Security model: we only trust the pushed callback body when its HMAC
 * signature verifies against the per-run secret we generated. Otherwise we
 * re-fetch the status with the user's api-token, so a forged callback can
 * never inject results. A thin or non-terminal payload also triggers the
 * authenticated fetch as a fallback.
 */
export async function resolveTerminalRun(
  z: ZObject,
  bundle: Bundle,
  kind: RunKind,
): Promise<TerminalRunPayload> {
  const output = (bundle.outputData ?? {}) as CreateOutputData;
  const runId = output.runId;
  const callback = bundle.cleanedRequest as TerminalRunPayload | undefined;

  const trusted = verifyCallbackFromBundle(bundle, output.webhookSecret);

  let payload: TerminalRunPayload | undefined =
    trusted && isTerminal(callback) ? callback : undefined;

  if (!payload && runId) {
    const fetched = await fetchRunStatus(z, kind, runId);
    if (isTerminal(fetched)) {
      payload = fetched;
    }
  }

  if (!payload) {
    throw new z.errors.Error(
      'StealthGPT callback could not be verified or the run is not yet complete.',
      'UnresolvedCallback',
      200,
    );
  }

  if (payload.status === 'failed' || payload.status === 'cancelled') {
    const error = payload.error;
    throw new z.errors.Error(
      error?.message ?? `Run ${payload.status}.`,
      error?.code ?? payload.status,
      200,
    );
  }

  return payload;
}
