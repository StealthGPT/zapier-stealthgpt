import { defineCreate } from 'zapier-platform-core';

import { BASE_URL, ENDPOINTS } from '../constants.js';
import type { CreateRunResponse, HumanizeTextInput } from '../types.js';
import {
  generateWebhookSecret,
  resolveIdempotencyKey,
  resolveTerminalRun,
} from '../utils/runs.js';

export default defineCreate({
  key: 'humanize_text',
  noun: 'Text',

  display: {
    label: 'Humanize Text',
    description:
      'Rewrite existing text into natural, human, publish-ready output via the StealthGPT humanizer. This step waits for the run to finish.',
  },

  operation: {
    inputFields: [
      {
        key: 'text',
        label: 'Text',
        type: 'text',
        required: true,
        helpText:
          'Existing text to humanize. This action rewrites text; it does not generate new content from a prompt.',
      },
      {
        key: 'qualityMode',
        label: 'Quality Mode',
        type: 'string',
        required: false,
        default: 'quality',
        choices: {
          quality: 'Quality (checks and repairs)',
          fast: 'Fast (single pass)',
        },
      },
      {
        key: 'model',
        label: 'Model',
        type: 'string',
        required: false,
        default: 'heavy',
        choices: {
          heavy: 'Heavy (full pipeline)',
          lite: 'Lite (light cleanup)',
        },
      },
      {
        key: 'outputFormat',
        label: 'Output Format',
        type: 'string',
        required: false,
        default: 'text',
        choices: { text: 'Plain text', markdown: 'Markdown' },
      },
      {
        key: 'idempotencyKey',
        label: 'Idempotency Key',
        type: 'string',
        required: false,
        helpText:
          'Optional. Reuse the same key to safely retry without enqueueing a duplicate run. A unique key is generated automatically if left blank.',
      },
    ],

    perform: async (z, bundle) => {
      const input = bundle.inputData as unknown as HumanizeTextInput;
      const callbackUrl = z.generateCallbackUrl();
      const webhookSecret = generateWebhookSecret();

      const response = await z.request<CreateRunResponse>({
        url: `${BASE_URL}${ENDPOINTS.humanizeRuns}`,
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'idempotency-key': resolveIdempotencyKey(input.idempotencyKey),
        },
        body: {
          text: input.text,
          qualityMode: input.qualityMode ?? 'quality',
          model: input.model ?? 'heavy',
          outputFormat: input.outputFormat ?? 'text',
          webhookUrl: callbackUrl,
          webhookSecret,
        },
      });

      return { ...response.data, webhookSecret };
    },

    performResume: (z, bundle) => resolveTerminalRun(z, bundle, 'humanize'),

    sample: {
      runId: 'stealthify-api-run:abc123',
      status: 'completed',
      createdAt: '2026-05-28T14:55:00.000Z',
      updatedAt: '2026-05-28T14:56:12.000Z',
      currentOperation: null,
      result: 'Renewable energy has clear benefits for communities...',
      howLikelyToBeDetected: 92,
      wordsSpent: 260,
      creditsSpent: 260,
      remainingCredits: 985000,
      billingMode: 'prepaid',
      meteredChargedCredits: 0,
    },

    outputFields: [
      { key: 'runId', label: 'Run ID' },
      { key: 'status', label: 'Status' },
      { key: 'result', label: 'Result' },
      {
        key: 'howLikelyToBeDetected',
        label: 'Human-Likeness Score',
        type: 'integer',
      },
      { key: 'wordsSpent', label: 'Words Spent', type: 'integer' },
      { key: 'creditsSpent', label: 'Credits Spent', type: 'integer' },
      { key: 'remainingCredits', label: 'Remaining Credits', type: 'integer' },
      { key: 'billingMode', label: 'Billing Mode' },
      {
        key: 'meteredChargedCredits',
        label: 'Metered Charged Credits',
        type: 'integer',
      },
    ],
  },
});
