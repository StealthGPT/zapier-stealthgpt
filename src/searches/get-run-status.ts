import { defineSearch } from 'zapier-platform-core';
import type { ZObject } from 'zapier-platform-core';

import { BASE_URL } from '../constants.js';
import type {
  GetRunStatusInput,
  RunKind,
  TerminalRunPayload,
} from '../types.js';
import { inferRunKind, statusPathFor } from '../utils/run-routing.js';

async function probe(
  z: ZObject,
  kind: RunKind,
  runId: string,
): Promise<TerminalRunPayload | null> {
  const response = await z.request<TerminalRunPayload>({
    url: `${BASE_URL}${statusPathFor(kind, runId)}`,
    method: 'GET',
    skipThrowForStatus: true,
  });

  if (response.status === 404) {
    return null;
  }
  // Defer non-404 errors to the standard error middleware behavior.
  response.throwForStatus();
  return response.data;
}

export default defineSearch({
  key: 'get_run_status',
  noun: 'Run',

  display: {
    label: 'Get Run Status',
    description:
      'Look up the current status and result of a StealthGPT run by its run ID. Useful for poll-based workflows or reconciling earlier runs.',
  },

  operation: {
    inputFields: [
      {
        key: 'runId',
        label: 'Run ID',
        type: 'string',
        required: true,
        helpText: 'The run ID returned when the run was created.',
      },
      {
        key: 'runType',
        label: 'Run Type',
        type: 'string',
        required: false,
        default: 'auto',
        choices: {
          auto: 'Auto-detect',
          agent: 'Long-form content (Stealth Agent)',
          humanize: 'Humanize text',
        },
        helpText:
          'Leave on Auto-detect unless lookups return nothing for a valid run ID.',
      },
    ],

    perform: async (z, bundle) => {
      const input = bundle.inputData as unknown as GetRunStatusInput;
      const runId = String(input.runId);
      const runType = input.runType ?? 'auto';

      let order: RunKind[];
      if (runType === 'agent' || runType === 'humanize') {
        order = [runType];
      } else {
        const inferred = inferRunKind(runId);
        order =
          inferred === 'unknown'
            ? ['agent', 'humanize']
            : [inferred, inferred === 'agent' ? 'humanize' : 'agent'];
      }

      for (const kind of order) {
        const result = await probe(z, kind, runId);
        if (result) {
          return [result];
        }
      }
      return [];
    },

    sample: {
      runId: 'stealthify-api-run:abc123',
      status: 'completed',
      result: 'Renewable energy has clear benefits for communities...',
      howLikelyToBeDetected: 92,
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
      { key: 'documentId', label: 'Document ID' },
      { key: 'creditsSpent', label: 'Credits Spent', type: 'integer' },
      { key: 'remainingCredits', label: 'Remaining Credits', type: 'integer' },
      { key: 'billingMode', label: 'Billing Mode' },
    ],
  },
});
