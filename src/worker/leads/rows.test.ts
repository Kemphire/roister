import assert from "node:assert/strict";
import { test } from "node:test";
import pl from "nodejs-polars";
import { validateHeaders } from "./header";

// rows.ts transitively imports @db (which parses env at module load), so
// placeholder values must be set before the dynamic import below.
process.env.DATABASE_URL ??= "postgresql://localhost:5432/roister-test";
process.env.JWT_SECRET ??= "test-secret";
process.env.ACCESS_TOKEN_EXPIRY ??= "3600";
process.env.REFRESH_TOKEN_EXPIRY ??= "86400";

const { classifyRows } = await import("./rows");

const CANONICAL_HEADER = [
	"email",
	"fullname",
	"firstname",
	"lastname",
	"title",
	"organization",
];

/** Reads a CSV string the same way importLeadRows does and classifies it. */
function classifyCsv(csv: string) {
	const df = pl.readCSV(Buffer.from(csv), {
		inferSchemaLength: 0,
		truncateRaggedLines: true,
	});
	const validation = validateHeaders(df.columns);
	assert.equal(validation.ok, true);
	if (!validation.ok) throw new Error("header unexpectedly invalid");
	return classifyRows({ df, columns: validation.columns });
}

test("maps all required values and captures extras", () => {
	const classified = classifyCsv(
		`${CANONICAL_HEADER.join(",")},Notes\n` +
			"jane@example.com,Jane Doe,Jane,Doe,Engineer,Acme,met at conference\n",
	);

	assert.equal(classified.ok.length, 1);
	assert.equal(classified.dropped.length, 0);
	assert.deepEqual(classified.ok[0], {
		idx: 0,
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
	const classified = classifyCsv(
		`${CANONICAL_HEADER.join(",")}\n` +
			"jane@example.com,Jane Doe,Jane,Doe,   ,Acme\n",
	);

	assert.equal(classified.ok.length, 0);
	assert.deepEqual(classified.dropped[0].missing, ["title"]);
	assert.deepEqual(classified.dropped[0].tooLong, []);
});

test("lists multiple missing columns from one row", () => {
	const classified = classifyCsv(
		`${CANONICAL_HEADER.join(",")}\n` +
			"jane@example.com,Jane Doe,Jane,Doe,,  \n",
	);

	assert.deepEqual(classified.dropped[0].missing, ["title", "organization"]);
	assert.deepEqual(classified.dropped[0].tooLong, []);
});

test("flags values over the varchar limit as too long", () => {
	const long = "a".repeat(256);
	const classified = classifyCsv(
		`${CANONICAL_HEADER.join(",")}\n` +
			`jane@example.com,Jane Doe,Jane,Doe,${long},${long}\n`,
	);

	assert.deepEqual(classified.dropped[0].missing, []);
	assert.deepEqual(classified.dropped[0].tooLong, ["title", "organization"]);
});

test("reports both missing and too long columns in one row", () => {
	const classified = classifyCsv(
		`${CANONICAL_HEADER.join(",")}\n` +
			`,Jane Doe,Jane,Doe,${"a".repeat(256)},Acme\n`,
	);

	assert.deepEqual(classified.dropped[0].missing, ["email"]);
	assert.deepEqual(classified.dropped[0].tooLong, ["title"]);
});

test("classifies duplicate email rows as ok without dedupe", () => {
	const row = "jane@example.com,Jane Doe,Jane,Doe,Engineer,Acme";
	const classified = classifyCsv(
		`${CANONICAL_HEADER.join(",")}\n${row}\n${row}\n`,
	);

	assert.equal(classified.ok.length, 2);
	assert.equal(classified.dropped.length, 0);
	assert.deepEqual(classified.ok[1].email, "jane@example.com");
});

test("last duplicate extra header wins", () => {
	const classified = classifyCsv(
		`${CANONICAL_HEADER.join(",")},Notes,Notes\n` +
			"jane@example.com,Jane Doe,Jane,Doe,Engineer,Acme,first,second\n",
	);

	assert.equal(classified.ok.length, 1);
	assert.deepEqual(classified.ok[0].extra, { Notes: "second" });
});

test("short row treats missing trailing cells as empty", () => {
	const classified = classifyCsv(
		`${CANONICAL_HEADER.join(",")}\njane@example.com,Jane Doe,Jane\n`,
	);

	assert.equal(classified.ok.length, 0);
	assert.deepEqual(classified.dropped[0].missing, [
		"lastname",
		"title",
		"organization",
	]);
});

test("dropped rows keep their original CSV data-row index", () => {
	const classified = classifyCsv(
		`${CANONICAL_HEADER.join(",")}\n` +
			",Jane Doe,Jane,Doe,Engineer,Acme\n" +
			"jane@example.com,Jane Doe,Jane,Doe,Engineer,Acme\n" +
			",Jane Doe,Jane,Doe,Engineer,Acme\n",
	);

	assert.deepEqual(
		classified.dropped.map((row) => row.idx),
		[0, 2],
	);
	assert.deepEqual(classified.ok, [
		{
			idx: 1,
			fullName: "Jane Doe",
			firstName: "Jane",
			lastName: "Doe",
			title: "Engineer",
			organization: "Acme",
			email: "jane@example.com",
			extra: {},
		},
	]);
});

test("empty data rows classify to nothing", () => {
	const classified = classifyCsv(`${CANONICAL_HEADER.join(",")}\n`);

	assert.equal(classified.ok.length, 0);
	assert.equal(classified.dropped.length, 0);
});

test("empty header text columns are ignored, not captured as extras", () => {
	const classified = classifyCsv(
		`Email,,${CANONICAL_HEADER.slice(1).join(",")}\n` +
			"jane@example.com,ignored,Jane Doe,Jane,Doe,Engineer,Acme\n",
	);

	assert.equal(classified.ok.length, 1);
	assert.deepEqual(classified.ok[0].extra, {});
});
