import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import zapier from 'zapier-platform-core';

import { WEBHOOK_HEADER } from '../constants.js';
import App from '../index.js';

const appTester = zapier.createAppTester(App);

const SECRET = 'c'.repeat(32);

function signedCallbackBundle(payload: Record<string, unknown>) {
  const rawBody = JSON.stringify(payload);
  const timestamp = String(Math.floor(Date.now() / 1000));
  const digest = createHmac('sha256', SECRET)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');

  return {
    authData: { apiToken: 'test-token' },
    inputData: {},
    outputData: {
      runId: String(payload.runId ?? 'run-1'),
      webhookSecret: SECRET,
    },
    cleanedRequest: payload,
    rawRequest: {
      method: 'POST' as const,
      content: rawBody,
      headers: {
        [WEBHOOK_HEADER.timestamp]: timestamp,
        [WEBHOOK_HEADER.signature]: `v1=${digest}`,
        [WEBHOOK_HEADER.runId]: String(payload.runId ?? 'run-1'),
      },
    },
  };
}

describe('generate_content.performResume', () => {
  it('returns the completed run on a verified callback', async () => {
    const bundle = signedCallbackBundle({
      runId: 'stealthify-agent-api-run:1',
      preset: 'seo',
      status: 'completed',
      documentId: 'doc_1',
      result: '# Title\n\nBody',
      outputWords: 1200,
      creditsSpent: 12000,
      remainingCredits: 988000,
      billingMode: 'prepaid',
      meteredChargedCredits: 0,
    });

    const result = (await appTester(
      App.creates.generate_content.operation.performResume!,
      bundle,
    )) as { status: string; result: string };

    expect(result.status).toBe('completed');
    expect(result.result).toContain('# Title');
  });

  it('throws on a failed run', async () => {
    const bundle = signedCallbackBundle({
      runId: 'stealthify-agent-api-run:2',
      status: 'failed',
      error: { code: 'generation_failed', message: 'Generation failed' },
    });

    await expect(
      appTester(App.creates.generate_content.operation.performResume!, bundle),
    ).rejects.toThrow('Generation failed');
  });
});

describe('humanize_text.performResume', () => {
  it('returns the humanized result and human-likeness score', async () => {
    const bundle = signedCallbackBundle({
      runId: 'stealthify-api-run:3',
      status: 'completed',
      result: 'Natural sounding output.',
      howLikelyToBeDetected: 91,
      wordsSpent: 120,
      creditsSpent: 120,
      remainingCredits: 990000,
      billingMode: 'prepaid',
      meteredChargedCredits: 0,
    });

    const result = (await appTester(
      App.creates.humanize_text.operation.performResume!,
      bundle,
    )) as { result: string; howLikelyToBeDetected: number };

    expect(result.result).toBe('Natural sounding output.');
    expect(result.howLikelyToBeDetected).toBe(91);
  });

  it('throws when the callback cannot be verified and there is no run id', async () => {
    const bundle = {
      authData: { apiToken: 'test-token' },
      inputData: {},
      outputData: { webhookSecret: SECRET },
      cleanedRequest: { status: 'completed', result: 'forged' },
      rawRequest: {
        method: 'POST' as const,
        content: JSON.stringify({ status: 'completed', result: 'forged' }),
        headers: {},
      },
    };

    await expect(
      appTester(App.creates.humanize_text.operation.performResume!, bundle),
    ).rejects.toThrow();
  });
});
