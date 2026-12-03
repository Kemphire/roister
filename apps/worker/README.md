# Worker

Vercel Queue consumer service for Roister background jobs. Each queue topic is
handled by a function under `api/`, configured in the root `vercel.json`.

## Queues

| Topic | Handler | Description |
| --- | --- | --- |
| `icp-doc-process` | `api/icp-doc.ts` | Fetches an ICP PDF from Vercel Blob, converts it to Markdown with `unpdf`, writes it to `campaigns/<campaignId>/icps/<icpDocId>.md`, and updates `icp_docs` plus `campaign_steps.icp_parse`. |
| `leads-csv-process` | `api/leads-csv.ts` | Validates the CSV header columns (case-insensitive), promotes the staging CSV to its final Blob key, and updates `lead_docs` plus `campaign_steps.import`. |

`hello` (`api/hello.ts`) remains as a minimal reference consumer.

## Environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres (Neon) connection string used by the worker jobs. |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob read/write token. Auto-read by `@vercel/blob` in production. |
| `VERCEL_OIDC_TOKEN` | Provided automatically by Vercel; no setup required. |

Copy `.env.example` to `.env` for local runs.

## Local jobs

Run a handler against a single record:

```sh
pnpm --filter @roister/worker job:icp <icpDocId>
pnpm --filter @roister/worker job:leads <leadDocId>
```

## Semantics

- Queues deliver at-least-once, so handlers must be idempotent.
- Blob and database writes are idempotent (overwrites keyed by record ID).
- A message is retried up to 3 deliveries before being dropped.
- PDF text extraction is text-first: scanned PDFs without a text layer are not
  OCRed and will fail or produce empty output.
