import type { Authentication, Bundle, ZObject } from 'zapier-platform-core';

import { BASE_URL, ENDPOINTS } from './constants.js';

const test = (z: ZObject, _bundle: Bundle) =>
  z.request({ url: `${BASE_URL}${ENDPOINTS.balance}` });

export default {
  type: 'custom',

  fields: [
    {
      key: 'apiToken',
      label: 'API Token',
      required: true,
      type: 'password',
      helpText:
        'Find your StealthGPT API token at [stealthgpt.ai/stealthapi](https://www.stealthgpt.ai/stealthapi). API access requires a payment method on file.',
    },
  ],

  test,

  // `test` returns the balance response, so `{{json.credits}}` is the
  // remaining prepaid word balance.
  connectionLabel: 'StealthGPT ({{json.credits}} credits)',
} satisfies Authentication;
