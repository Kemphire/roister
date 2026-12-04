import assert from "node:assert/strict";
import { test } from "node:test";
import { validateHeaders } from "./header";

// rows.ts transitively imports @db (which parses env at module load), so
// placeholder values must be set before the dynamic import below.
process.env.DATABASE_URL ??= "postgresql://localhost:5432/roister-test";
process.env.JWT_SECRET ??= "test-secret";
process.env.ACCESS_TOKEN_EXPIRY ??= "3600";
process.env.REFRESH_TOKEN_EXPIRY ??= "86400";

const { classifyRow } = await import("./rows");

const CANONICAL_HEADER = [
	"email",
	"fullname",
	"firstname",
	"lastname",
	"title",
	"organization",
];

function columnsFor(header: string[]) {
	const result = validateHeaders(header);
	assert.equal(result.ok, true);
	if (!result.ok) throw new Error("header unexpectedly invalid");
	return result.columns;
}

test("maps all required values and captures extras", () => {
	const columns = columnsFor([...CANONICAL_HEADER, "Notes"]);
	const result = classifyRow({
		row: [
			"jane@example.com",
			"Jane Doe",
			"Jane",
			"Doe",
			"Engineer",
			"Acme",
			"met at conference",
		],
		header: [...CANONICAL_HEADER, "Notes"],
		columns,
	});

	assert.equal(result.ok, true);
	if (!result.ok) return;
	assert.deepEqual(result, {
		ok: true,
		fullName: "Jane Doe",
		firstName: "Jane",
		lastName: "Doe",
		title: "Engineer",
		organization: "Acme",
		email: "jane@example.com",
		extra: { Notes: "met at conference" },
	});
});

test("whitespace-only required value counts as missing", () => {
	const columns = columnsFor(CANONICAL_HEADER);
	const result = classifyRow({
		row: ["jane@example.com", "Jane Doe", "Jane", "Doe", "   ", "Acme"],
		header: CANONICAL_HEADER,
		columns,
	});

	assert.equal(result.ok, false);
	if (result.ok) return;
	assert.deepEqual(result.missing, ["title"]);
});

test("lists multiple missing columns from one row", () => {
	const columns = columnsFor(CANONICAL_HEADER);
	const result = classifyRow({
		row: ["jane@example.com", "Jane Doe", "Jane", "Doe", "", "  "],
		header: CANONICAL_HEADER,
		columns,
	});

	assert.equal(result.ok, false);
	if (result.ok) return;
	assert.deepEqual(result.missing, ["title", "organization"]);
	assert.deepEqual(result.tooLong, []);
});

test("flags values over the varchar limit as too long", () => {
	const columns = columnsFor(CANONICAL_HEADER);
	const long = "a".repeat(256);
	const result = classifyRow({
		row: ["jane@example.com", "Jane Doe", "Jane", "Doe", long, long],
		header: CANONICAL_HEADER,
		columns,
	});

	assert.equal(result.ok, false);
	if (result.ok) return;
	assert.deepEqual(result.missing, []);
	assert.deepEqual(result.tooLong, ["title", "organization"]);
});

test("reports both missing and too long columns in one row", () => {
	const columns = columnsFor(CANONICAL_HEADER);
	const result = classifyRow({
		row: ["", "Jane Doe", "Jane", "Doe", "a".repeat(256), "Acme"],
		header: CANONICAL_HEADER,
		columns,
	});

	assert.equal(result.ok, false);
	if (result.ok) return;
	assert.deepEqual(result.missing, ["email"]);
	assert.deepEqual(result.tooLong, ["title"]);
});

test("classifies duplicate email rows as ok without dedupe", () => {
	const columns = columnsFor(CANONICAL_HEADER);
	const row = [
		"jane@example.com",
		"Jane Doe",
		"Jane",
		"Doe",
		"Engineer",
		"Acme",
	];

	const first = classifyRow({ row, header: CANONICAL_HEADER, columns });
	const second = classifyRow({ row, header: CANONICAL_HEADER, columns });

	assert.equal(first.ok, true);
	assert.equal(second.ok, true);
});

test("last duplicate extra header wins", () => {
	const header = [...CANONICAL_HEADER, "Notes", "Notes"];
	const columns = columnsFor(header);
	const result = classifyRow({
		row: [
			"jane@example.com",
			"Jane Doe",
			"Jane",
			"Doe",
			"Engineer",
			"Acme",
			"first",
			"second",
		],
		header,
		columns,
	});

	assert.equal(result.ok, true);
	if (!result.ok) return;
	assert.deepEqual(result.extra, { Notes: "second" });
});

test("short row treats missing trailing cells as empty", () => {
	const columns = columnsFor(CANONICAL_HEADER);
	const result = classifyRow({
		row: ["jane@example.com", "Jane Doe", "Jane"],
		header: CANONICAL_HEADER,
		columns,
	});

	assert.equal(result.ok, false);
	if (result.ok) return;
	assert.deepEqual(result.missing, ["lastname", "title", "organization"]);
});
