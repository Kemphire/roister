import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeHeader, validateHeaders } from "./header.js";

test("accepts the canonical header", () => {
	const result = validateHeaders([
		"email",
		"fullname",
		"firstname",
		"lastname",
		"title",
	]);

	assert.equal(result.ok, true);
	if (!result.ok) return;
	assert.deepEqual(result.columns, {
		email: 0,
		fullname: 1,
		firstname: 2,
		lastname: 3,
		title: 4,
	});
});

test("normalizes casing, spaces, and punctuation", () => {
	assert.equal(normalizeHeader("\uFEFF  Full-Name "), "fullname");
	assert.equal(normalizeHeader("E-mail"), "email");

	const result = validateHeaders([
		"E-mail",
		"FULL NAME",
		"Given Name",
		"Surname",
		"Job Title",
	]);

	assert.equal(result.ok, true);
	if (!result.ok) return;
	assert.deepEqual(result.columns, {
		email: 0,
		fullname: 1,
		firstname: 2,
		lastname: 3,
		title: 4,
	});
});

test("reports missing required columns", () => {
	const result = validateHeaders(["email", "full name", "first name"]);

	assert.equal(result.ok, false);
	if (result.ok) return;
	assert.deepEqual(result.missing, ["lastname", "title"]);
});

test("keeps the first index when an alias appears twice", () => {
	const result = validateHeaders([
		"name",
		"fullname",
		"email",
		"firstname",
		"lastname",
		"title",
	]);

	assert.equal(result.ok, true);
	if (!result.ok) return;
	assert.equal(result.columns.fullname, 1);
});
