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

  // No suitable per-account identifier (email/name) is returned by the balance
  // endpoint, so we leave the connection label blank and let Zapier
  // number-label connections, per the publishing requirements.
} satisfies Authentication;
