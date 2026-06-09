import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';

import { verifyWebhookSignature } from '../utils/webhook-signature.js';

const SECRET = 'a'.repeat(32);

function sign(rawBody: string, timestamp: string, secret = SECRET): string {
  const digest = createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');
  return `v1=${digest}`;
}

describe('verifyWebhookSignature', () => {
  const rawBody = JSON.stringify({ runId: 'r1', status: 'completed' });
  const now = String(Math.floor(Date.now() / 1000));

  it('accepts a valid, fresh signature', () => {
    expect(
      verifyWebhookSignature({
        rawBody,
        timestamp: now,
        signature: sign(rawBody, now),
        secret: SECRET,
      }),
    ).toBe(true);
  });

  it('rejects a tampered body', () => {
    expect(
      verifyWebhookSignature({
        rawBody: `${rawBody} `,
        timestamp: now,
        signature: sign(rawBody, now),
        secret: SECRET,
      }),
    ).toBe(false);
  });

  it('rejects a wrong secret', () => {
    expect(
      verifyWebhookSignature({
        rawBody,
        timestamp: now,
        signature: sign(rawBody, now, 'b'.repeat(32)),
        secret: SECRET,
      }),
    ).toBe(false);
  });

  it('rejects a stale timestamp', () => {
    const stale = String(Math.floor(Date.now() / 1000) - 3600);
    expect(
      verifyWebhookSignature({
        rawBody,
        timestamp: stale,
        signature: sign(rawBody, stale),
        secret: SECRET,
      }),
    ).toBe(false);
  });

  it('rejects missing signature, timestamp, or secret', () => {
    expect(
      verifyWebhookSignature({
        rawBody,
        timestamp: undefined,
        signature: sign(rawBody, now),
        secret: SECRET,
      }),
    ).toBe(false);
    expect(
      verifyWebhookSignature({
        rawBody,
        timestamp: now,
        signature: undefined,
        secret: SECRET,
      }),
    ).toBe(false);
  });

  it('rejects a malformed signature header', () => {
    expect(
      verifyWebhookSignature({
        rawBody,
        timestamp: now,
        signature: 'not-a-real-signature',
        secret: SECRET,
      }),
    ).toBe(false);
  });
});
