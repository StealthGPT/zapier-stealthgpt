# StealthGPT for Zapier

Generate natural, human, publish-ready long-form content and humanize existing
text directly inside your Zaps, powered by the [StealthGPT](https://www.stealthgpt.ai)
API.

This is a [Zapier Platform CLI](https://docs.zapier.com/platform/reference/cli-docs)
integration written in TypeScript. It runs on Zapier's infrastructure — there is
no server to host. It calls only the public StealthGPT REST API over HTTPS and
contains no secrets.

## What it does

- **Generate Long-Form Content** — runs the StealthGPT Stealth Agent pipeline
  (research → draft → optional fact-check → humanize → optional images) and
  returns final markdown. Supports `seo`, `academic`, and `social` presets.
- **Humanize Text** — rewrites existing text into natural, human-sounding output,
  with a human-likeness score on the result.
- **Get Run Status** — looks up a run by ID for poll-based workflows.

Both generation actions are **asynchronous**. A run can take several minutes, so
the integration uses Zapier's callback mechanism (`performResume`): the step
starts the run, pauses, and resumes automatically when StealthGPT delivers the
result via a signed webhook. No long synchronous request is held open.

## Authentication

API-key based. Users provide their **API Token** from
[stealthgpt.ai/stealthapi](https://www.stealthgpt.ai/stealthapi). The token is
sent in the `api-token` header on every request. The connection is verified
against `GET /api/stealthify/balance`, and the connection label shows the
remaining prepaid credits.

## Webhook security

When a run is created, the integration generates a per-run signing secret and
passes it as `webhookSecret`. StealthGPT signs the callback with HMAC-SHA256 over
`${timestamp}.${rawBody}` and sends it in the `x-stealthgpt-signature` header
(`v1={hex}`). On resume, the integration:

1. Verifies the signature against the per-run secret (rejecting stale timestamps).
2. Only trusts the pushed body if the signature is valid.
3. Otherwise re-fetches the authoritative status with the user's API token, so a
   forged callback can never inject a result.

## Development

This project uses [pnpm](https://pnpm.io) (pinned via the `packageManager`
field). If you don't have it, enable it with `corepack enable`.

```bash
pnpm install       # install dependencies
pnpm run build     # compile TypeScript to dist/
pnpm test          # build + run the unit test suite (Vitest)
pnpm run lint      # Biome lint + format check
pnpm run lint:fix  # Biome autofix
pnpm run validate  # zapier-platform validate (structural + integration checks)
```

### Live tests

The unit suite never spends credits. A small set of live tests runs only when
`API_TOKEN` is present and only exercises read-only endpoints (balance, unknown
run lookup). Copy `.env.example` to `.env` (gitignored) and set your token:

```bash
cp .env.example .env
# edit .env to set API_TOKEN
pnpm test
```

## Deploy

Requires Zapier Platform CLI v18.0.6+ (this repo pins v19), which detects and
respects pnpm during `build`/`push`.

```bash
pnpm exec zapier-platform register "StealthGPT"   # one-time: creates the app + .zapierapprc
pnpm run push                                     # build and upload a new version
pnpm exec zapier-platform promote <version>       # make a version public (after review)
```

Notes on secrets and hygiene (this is a **public** repo):

- The deploy key lives in `~/.zapierrc` (outside the repo) and is **never**
  committed. For CI, use a `ZAPIER_DEPLOY_KEY` GitHub Actions secret.
- `.zapierapprc` (the app ID) is safe to commit.
- `.env` (local test token) is gitignored and must never be committed.
- End users enter their own API token in their Zapier connection at runtime.

## Project structure

```
src/
  index.ts                     App definition
  authentication.ts            Custom API-key auth (test + connection label)
  middleware.ts                Injects api-token; maps API errors to Zapier errors
  constants.ts                 Base URL, endpoints, webhook header names
  types.ts                     Request/response and input types
  utils/
    webhook-signature.ts       HMAC-SHA256 callback verification
    run-routing.ts             Routes a run ID to the correct status endpoint
    runs.ts                    Secret/idempotency helpers + resume resolution
  creates/
    generate-content.ts        Stealth Agent generation (async callback)
    humanize-text.ts           Humanization (async callback)
  searches/
    get-run-status.ts          Run status lookup (poll fallback)
  test/                        Vitest unit + gated live tests
```

## API reference

StealthGPT API docs: <https://docs.stealthgpt.ai> (the published OpenAPI 3.1
spec is canonical). This integration uses the asynchronous `/runs` endpoints.

## License

MIT
