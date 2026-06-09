import { defineCreate } from 'zapier-platform-core';

import { BASE_URL, ENDPOINTS } from '../constants.js';
import type { CreateRunResponse, GenerateContentInput } from '../types.js';
import {
  generateWebhookSecret,
  resolveIdempotencyKey,
  resolveTerminalRun,
} from '../utils/runs.js';

export default defineCreate({
  key: 'generate_content',
  noun: 'Content',

  display: {
    label: 'Generate Long-Form Content',
    description:
      'Run the StealthGPT Stealth Agent to research, draft, and humanize long-form content, returning publish-ready markdown. This step waits for the run to finish.',
  },

  operation: {
    inputFields: [
      {
        key: 'preset',
        label: 'Preset',
        type: 'string',
        required: true,
        default: 'seo',
        choices: {
          seo: 'SEO article',
          academic: 'Academic',
          social: 'Social post',
        },
        altersDynamicFields: true,
        helpText:
          'Content style. **Social** requires a target platform; **SEO** and **Academic** generate long-form documents.',
      },
      {
        key: 'prompt',
        label: 'Prompt',
        type: 'text',
        required: true,
        helpText: 'Topic, brief, or instructions for the content to generate.',
      },
      (_z, bundle) =>
        bundle.inputData.preset === 'social'
          ? [
              {
                key: 'platform',
                label: 'Platform',
                type: 'string',
                required: true,
                choices: { linkedin: 'LinkedIn', medium: 'Medium' },
                helpText: 'Target platform for the social post.',
              },
            ]
          : [],
      {
        key: 'enableFactCheck',
        label: 'Enable Fact Check',
        type: 'boolean',
        required: false,
        default: 'false',
        helpText: 'Run a fact-check pass before humanization.',
      },
      {
        key: 'enableImageGeneration',
        label: 'Enable Image Generation',
        type: 'boolean',
        required: false,
        default: 'false',
        helpText: 'Allow the agent to embed generated images in the markdown.',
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
      const input = bundle.inputData as unknown as GenerateContentInput;
      const callbackUrl = z.generateCallbackUrl();
      const webhookSecret = generateWebhookSecret();

      const body: Record<string, unknown> = {
        preset: input.preset,
        prompt: input.prompt,
        enableFactCheck: input.enableFactCheck ?? false,
        enableImageGeneration: input.enableImageGeneration ?? false,
        webhookUrl: callbackUrl,
        webhookSecret,
      };
      if (input.preset === 'social') {
        body.platform = input.platform;
      }

      const response = await z.request<CreateRunResponse>({
        url: `${BASE_URL}${ENDPOINTS.agentRuns}`,
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'idempotency-key': resolveIdempotencyKey(input.idempotencyKey),
        },
        body,
      });

      // Returning after generating the callback URL pauses this step until
      // StealthGPT posts the terminal run back. The secret is persisted so
      // `performResume` can verify the callback signature.
      return { ...response.data, webhookSecret };
    },

    performResume: (z, bundle) => resolveTerminalRun(z, bundle, 'agent'),

    sample: {
      runId: 'stealthify-agent-api-run:abc123',
      preset: 'seo',
      status: 'completed',
      createdAt: '2026-05-28T14:55:00.000Z',
      updatedAt: '2026-05-28T14:59:42.000Z',
      currentStepId: null,
      currentOperation: null,
      documentId: 'doc_abc123',
      result: '# Choosing PostgreSQL vs MySQL\n\nWhen you are...',
      outputWords: 1820,
      creditsSpent: 18200,
      remainingCredits: 981800,
      billingMode: 'prepaid',
      meteredChargedCredits: 0,
    },

    outputFields: [
      { key: 'runId', label: 'Run ID' },
      { key: 'status', label: 'Status' },
      { key: 'preset', label: 'Preset' },
      { key: 'documentId', label: 'Document ID' },
      { key: 'result', label: 'Result (Markdown)' },
      { key: 'outputWords', label: 'Output Words', type: 'integer' },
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
