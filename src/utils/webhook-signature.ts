import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Bundle } from 'zapier-platform-core';

import { WEBHOOK_HEADER, WEBHOOK_TOLERANCE_SECONDS } from '../constants.js';

interface VerifyArgs {
  rawBody: string;
  timestamp: string | undefined;
  signature: string | undefined;
  secret: string;
}

/**
 * Verifies a StealthGPT webhook signature.
 *
 * The signature header is `v1={hex_hmac_sha256}` computed over
 * `${timestamp}.${rawBody}` with HMAC-SHA256, using the per-run secret.
 * Stale timestamps (older than the tolerance) are rejected to limit replay.
 */
export function verifyWebhookSignature({
  rawBody,
  timestamp,
  signature,
  secret,
}: VerifyArgs): boolean {
  if (!signature || !timestamp || !secret) {
    return false;
  }

  const timestampSeconds = Number(timestamp);
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (
    !Number.isFinite(timestampSeconds) ||
    Math.abs(nowSeconds - timestampSeconds) > WEBHOOK_TOLERANCE_SECONDS
  ) {
    return false;
  }

  const [version, receivedDigest] = signature.split('=');
  if (version !== 'v1' || !receivedDigest) {
    return false;
  }

  const expectedDigest = createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');

  let expected: Buffer;
  let received: Buffer;
  try {
    expected = Buffer.from(expectedDigest, 'hex');
    received = Buffer.from(receivedDigest, 'hex');
  } catch {
    return false;
  }

  return (
    expected.length === received.length && timingSafeEqual(expected, received)
  );
}

/** Case-insensitive header lookup over the raw callback request. */
function readHeader(
  headers: Record<string, string> | undefined,
  name: string,
): string | undefined {
  if (!headers) {
    return undefined;
  }
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === target) {
      return value;
    }
  }
  return undefined;
}

/**
 * Verifies the callback currently held in `bundle.rawRequest` against the
 * secret stored by `perform`. Uses the raw body exactly as received, since
 * re-serializing parsed JSON would change the bytes and break the digest.
 */
export function verifyCallbackFromBundle(
  bundle: Bundle,
  secret: string | undefined,
): boolean {
  if (!secret) {
    return false;
  }
  const raw = bundle.rawRequest;
  if (!raw?.content) {
    return false;
  }
  return verifyWebhookSignature({
    rawBody: raw.content,
    timestamp: readHeader(raw.headers, WEBHOOK_HEADER.timestamp),
    signature: readHeader(raw.headers, WEBHOOK_HEADER.signature),
    secret,
  });
}
