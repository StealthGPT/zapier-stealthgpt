import { describe, expect, it } from 'vitest';

import { inferRunKind, statusPathFor } from '../utils/run-routing.js';

describe('inferRunKind', () => {
  it('detects humanize run ids', () => {
    expect(inferRunKind('stealthify-api-run:abc123')).toBe('humanize');
  });

  it('detects agent run ids', () => {
    expect(inferRunKind('stealthify-agent-api-run:abc123')).toBe('agent');
  });

  it('returns unknown for unrecognized ids', () => {
    expect(inferRunKind('xyz-987')).toBe('unknown');
  });
});

describe('statusPathFor', () => {
  it('builds the agent status path', () => {
    expect(statusPathFor('agent', 'run:1')).toBe(
      '/api/stealthify/agent/runs/run%3A1',
    );
  });

  it('builds the humanize status path', () => {
    expect(statusPathFor('humanize', 'run:1')).toBe(
      '/api/stealthify/runs/run%3A1',
    );
  });
});
