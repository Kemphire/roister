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
