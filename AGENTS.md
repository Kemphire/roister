# Agent Guidelines

## Prefer compile-time types over runtime reflection

- Use typed columns wherever the data shape is known. For Drizzle, type `jsonb()` columns with `.$type<T>()` and define named metadata types close to the schema.
- Prefer the source-of-truth DB row types (`LeadDoc`, `IcpDoc`, etc.) over casting values at runtime.
- Do not add runtime reflection/validation helpers like `asMetadata()` when the column type already describes the shape. Read the typed value directly.
- Avoid unnecessary derived or wrapper types when the DB type is sufficient. In particular, do not invent types like `UploadedLeadDoc` / `UploadedIcpDoc` solely to avoid handling nullable columns at the call site.
- Keep metadata minimal. Do not duplicate data that already has a dedicated column (for example, do not store `originalFileName` when `fileName` already exists).
- Do not transform or sanitize original file names; store and use the original name as-is.
- Type-only schema changes such as adding `.$type<T>()` do not require a database migration.

Example:

```ts
export type LeadDocMetadata = {
	fileUrl?: string;
	error?: string;
};

export const leadsDocs = pgTable("lead_docs", {
	// ...
	metadata: jsonb().$type<LeadDocMetadata>().default({}),
});
```

## Non-null assertions and unsafe operators

- `!` and similar unsafe operators are allowed when the value is guaranteed by control flow or by a preceding successful operation, even if the TypeScript/DB type is nullable.
- Example: after a successful upload and insert, `leadDoc.fileKey!` and `leadDoc.metadata!.fileUrl!` are acceptable.
- Prefer `!` over adding artificial wrapper types or broad casts just to satisfy the compiler.
- Do not use `!` for genuinely optional data. If a value may legitimately be absent, handle it explicitly (`??`, checks, defaults).
- If Biome flags `lint/style/noNonNullAssertion`, keep the suppression local and explain why:

```ts
// biome-ignore lint/style/noNonNullAssertion: upload succeeded, value is guaranteed
fileKey: leadDoc.fileKey!,
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
