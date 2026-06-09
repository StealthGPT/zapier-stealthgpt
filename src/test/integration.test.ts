import { beforeAll, describe, expect, it } from 'vitest';
import zapier from 'zapier-platform-core';

import App from '../index.js';
import type { TerminalRunPayload } from '../types.js';

const appTester = zapier.createAppTester(App);

// Load .env into process.env at collection time so the gate below works.
zapier.tools.env.inject();

// These tests hit the live StealthGPT API. They run only when API_TOKEN is set.
// The humanize end-to-end test creates a real run and therefore spends a small
// number of (metered) credits. The agent end-to-end test is expensive and runs
// only when RUN_AGENT_E2E is also set.
const hasToken = Boolean(process.env.API_TOKEN);
const runAgentE2E = Boolean(process.env.RUN_AGENT_E2E);

const authData = { apiToken: process.env.API_TOKEN ?? '' };
const TERMINAL = new Set(['completed', 'failed', 'cancelled']);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function pollUntilTerminal(
  runId: string,
  runType: 'agent' | 'humanize',
  { timeoutMs, intervalMs }: { timeoutMs: number; intervalMs: number },
): Promise<TerminalRunPayload> {
  const deadline = Date.now() + timeoutMs;
  let last: TerminalRunPayload | undefined;
  while (Date.now() < deadline) {
    const results = (await appTester(
      App.searches.get_run_status.operation.perform,
      { authData, inputData: { runId, runType } },
    )) as TerminalRunPayload[];
    last = results[0];
    if (last?.status && TERMINAL.has(last.status)) {
      return last;
    }
    await sleep(intervalMs);
  }
  throw new Error(
    `Run ${runId} did not reach a terminal state in time (last status: ${last?.status ?? 'none'}).`,
  );
}

describe.skipIf(!hasToken)('live API', () => {
  beforeAll(() => {
    zapier.tools.env.inject();
  });

  it('authenticates and reports a numeric balance', async () => {
    const response = await appTester(App.authentication.test, { authData });
    expect(response.status).toBe(200);
    expect(typeof response.data.credits).toBe('number');
  });

  it('rejects an invalid token', async () => {
    await expect(
      appTester(App.authentication.test, {
        authData: { apiToken: 'definitely-invalid-token' },
      }),
    ).rejects.toThrow();
  });

  it('returns no results for an unknown run id', async () => {
    const results = await appTester(
      App.searches.get_run_status.operation.perform,
      {
        authData,
        inputData: {
          runId: 'stealthify-api-run:does-not-exist',
          runType: 'humanize',
        },
      },
    );
    expect(results).toHaveLength(0);
  });

  it('humanizes text end-to-end against the real API', async () => {
    const created = (await appTester(
      App.creates.humanize_text.operation.perform,
      {
        authData,
        inputData: {
          text: 'Artificial intelligence tools are increasingly utilized by organizations in order to optimize their operational workflows and enhance overall productivity across departments.',
          qualityMode: 'fast',
          model: 'lite',
          outputFormat: 'text',
        },
      },
    )) as { runId: string; status: string };

    expect(created.status).toBe('queued');
    expect(created.runId).toBeTruthy();

    const run = await pollUntilTerminal(created.runId, 'humanize', {
      timeoutMs: 240_000,
      intervalMs: 5_000,
    });

    expect(run.status).toBe('completed');
    expect(typeof run.result).toBe('string');
    expect((run.result as string).length).toBeGreaterThan(0);
    expect(typeof run.howLikelyToBeDetected).toBe('number');

    // Auto-detect routing should also resolve the same run.
    const [viaAuto] = (await appTester(
      App.searches.get_run_status.operation.perform,
      { authData, inputData: { runId: created.runId, runType: 'auto' } },
    )) as TerminalRunPayload[];
    expect(viaAuto?.runId).toBe(created.runId);
  }, 260_000);

  it.skipIf(!runAgentE2E)(
    'generates long-form content end-to-end against the real API',
    async () => {
      const created = (await appTester(
        App.creates.generate_content.operation.perform,
        {
          authData,
          inputData: {
            preset: 'seo',
            prompt: 'Write a short overview of the benefits of unit testing.',
          },
        },
      )) as { runId: string; status: string };

      expect(created.status).toBe('queued');

      const run = await pollUntilTerminal(created.runId, 'agent', {
        timeoutMs: 590_000,
        intervalMs: 10_000,
      });

      expect(run.status).toBe('completed');
      expect(typeof run.result).toBe('string');
      expect((run.result as string).length).toBeGreaterThan(0);
    },
    600_000,
  );
});
