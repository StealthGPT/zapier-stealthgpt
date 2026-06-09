export type RunStatus =
  | 'queued'
  | 'running'
  | 'completed'
  | 'failed'
  | 'cancelled';

export type BillingMode = 'prepaid' | 'payg';

export type AgentPreset = 'academic' | 'seo' | 'social';
export type SocialPlatform = 'linkedin' | 'medium';
export type QualityMode = 'fast' | 'quality';
export type HumanizeModel = 'heavy' | 'lite';
export type OutputFormat = 'text' | 'markdown';

export interface CreateRunResponse {
  runId: string;
  status: 'queued';
  statusUrl: string;
}

export interface RunError {
  code: string;
  message: string;
}

/** Shared billing fields returned on every completed run. */
export interface BillingFields {
  creditsSpent: number;
  remainingCredits: number;
  billingMode: BillingMode;
  meteredChargedCredits: number;
}

export interface AgentCompletedRun extends BillingFields {
  runId: string;
  preset: AgentPreset;
  createdAt: string;
  updatedAt: string;
  currentStepId: string | null;
  currentOperation: string | null;
  status: 'completed';
  documentId: string;
  result: string;
  outputWords: number;
}

export interface HumanizeCompletedRun extends BillingFields {
  runId: string;
  createdAt: string;
  updatedAt: string;
  currentOperation: string | null;
  status: 'completed';
  result: string;
  howLikelyToBeDetected: number;
  wordsSpent: number;
}

export interface FailedRun {
  runId: string;
  status: 'failed' | 'cancelled';
  error: RunError;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * The webhook callback body and the status-endpoint body share the same
 * shape. We read it defensively because Zapier hands us untyped JSON.
 */
export interface TerminalRunPayload {
  runId?: string;
  status?: RunStatus;
  error?: RunError;
  result?: string;
  [key: string]: unknown;
}

/** What `perform` stores so `performResume` can verify and recover. */
export interface CreateOutputData {
  runId?: string;
  status?: string;
  statusUrl?: string;
  webhookSecret?: string;
}

export type RunKind = 'agent' | 'humanize';

export interface GenerateContentInput {
  preset: AgentPreset;
  prompt: string;
  platform?: SocialPlatform;
  enableFactCheck?: boolean;
  enableImageGeneration?: boolean;
  idempotencyKey?: string;
}

export interface HumanizeTextInput {
  text: string;
  qualityMode?: QualityMode;
  model?: HumanizeModel;
  outputFormat?: OutputFormat;
  idempotencyKey?: string;
}

export interface GetRunStatusInput {
  runId: string;
  runType?: 'auto' | RunKind;
}
