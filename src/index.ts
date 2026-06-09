import zapier, { defineApp } from 'zapier-platform-core';

import packageJson from '../package.json' with { type: 'json' };

import authentication from './authentication.js';
import generateContent from './creates/generate-content.js';
import humanizeText from './creates/humanize-text.js';
import { afters, befores } from './middleware.js';
import getRunStatus from './searches/get-run-status.js';

export default defineApp({
  version: packageJson.version,
  platformVersion: zapier.version,

  authentication,
  beforeRequest: [...befores],
  afterResponse: [...afters],

  // Keep Zapier's default input cleaning, but declare it explicitly so the
  // behavior is predictable across all actions.
  flags: { cleanInputData: true },

  triggers: {},

  searches: {
    [getRunStatus.key]: getRunStatus,
  },

  creates: {
    [generateContent.key]: generateContent,
    [humanizeText.key]: humanizeText,
  },
});
