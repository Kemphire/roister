import assert from "node:assert/strict";
import { test } from "node:test";
import { buildSeenEmailSet, findDuplicateEmails } from "./duplicates";

test("findDuplicateEmails returns emails seen again within the batch", () => {
	const leads = [
		{ rowNum: 1, email: "a@b.com" },
		{ rowNum: 2, email: "c@d.com" },
		{ rowNum: 3, email: "A@B.com" },
		{ rowNum: 4, email: "a@b.com" },
	];

	assert.deepEqual(findDuplicateEmails(leads), ["a@b.com"]);
});

test("findDuplicateEmails treats already-seen emails as preceding leads", () => {
	const leads = [
		{ rowNum: 1, email: "x@y.com" },
		{ rowNum: 2, email: "a@b.com" },
	];

	assert.deepEqual(findDuplicateEmails(leads, ["A@B.com"]), ["a@b.com"]);
});

test("findDuplicateEmails does not mutate alreadySeenEmails", () => {
	const seen = new Set(["a@b.com"]);
	findDuplicateEmails([{ rowNum: 1, email: "a@b.com" }], seen);

	assert.deepEqual([...seen], ["a@b.com"]);
});

test("findDuplicateEmails does not mutate the input order", () => {
	const leads = [
		{ rowNum: 2, email: "a@b.com" },
		{ rowNum: 1, email: "a@b.com" },
	];

	assert.deepEqual(findDuplicateEmails(leads), ["a@b.com"]);
	assert.deepEqual(
		leads.map((lead) => lead.rowNum),
		[2, 1],
	);
});

test("findDuplicateEmails returns an empty list when there are no duplicates", () => {
	const leads = [
		{ rowNum: 1, email: "a@b.com" },
		{ rowNum: 2, email: "c@d.com" },
	];

	assert.deepEqual(findDuplicateEmails(leads), []);
});

test("buildSeenEmailSet returns normalized emails", () => {
	const seen = buildSeenEmailSet([
		{ rowNum: 1, email: "Jane@ACME.com" },
		{ rowNum: 2, email: " bob@corp.io " },
	]);

	assert.deepEqual([...seen].sort(), ["bob@corp.io", "jane@acme.com"]);
});

test("buildSeenEmailSet returns an empty set for no leads", () => {
	assert.deepEqual(buildSeenEmailSet([]), new Set());
});
