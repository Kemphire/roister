import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateLead, type PreprocessEvaluation } from "./pipeline";

function verdict(
	evaluation: PreprocessEvaluation,
): PreprocessEvaluation["verdict"] {
	return evaluation.verdict;
}

function reason(evaluation: PreprocessEvaluation): string {
	if (evaluation.verdict === "ok") {
		throw new Error("expected a non-ok verdict");
	}
	return evaluation.reason;
}

test("malformed email short-circuits first", () => {
	const result = evaluateLead({
		email: "bad-email",
		companyWebsite: "acme.com",
	});

	assert.equal(result.verdict, "malformed");
	assert.equal(reason(result), "invalid email format");
});

test("duplicate email is detected case-insensitively against seen emails", () => {
	const result = evaluateLead({ email: "a@b.com" }, ["A@B.com"]);

	assert.equal(result.verdict, "duplicate");
	assert.equal(reason(result), "duplicate email address");
});

test("personal provider is dropped when there is no website", () => {
	const result = evaluateLead({ email: "jane@gmail.com", companyWebsite: "" });

	assert.equal(result.verdict, "personal_email");
});

test("personal provider is dropped when the company domain differs", () => {
	const result = evaluateLead({
		email: "jane@gmail.com",
		companyWebsite: "acme.com",
	});

	assert.equal(result.verdict, "personal_email");
});

test("personal provider is kept when the company domain equals the email domain", () => {
	const result = evaluateLead({
		email: "jane@gmail.com",
		companyWebsite: "gmail.com",
	});

	assert.equal(result.verdict, "ok");
});

test("domain mismatch is reported", () => {
	const result = evaluateLead({
		email: "lee@otherco.co",
		companyWebsite: "acme.com",
	});

	assert.equal(result.verdict, "domain_mismatch");
	assert.match(reason(result), /otherco\.co/);
	assert.match(reason(result), /acme\.com/);
});

test("matching and root-variant domains are ok", () => {
	assert.equal(
		verdict(
			evaluateLead({ email: "john@acme.com", companyWebsite: "acme.com" }),
		),
		"ok",
	);
	assert.equal(
		verdict(evaluateLead({ email: "pat@acme.io", companyWebsite: "acme.com" })),
		"ok",
	);
});

test("unparseable website skips the domain check", () => {
	assert.equal(
		verdict(evaluateLead({ email: "a@b.com", companyWebsite: "not a url" })),
		"ok",
	);
});

test("a missing website means no domain check at all", () => {
	assert.equal(verdict(evaluateLead({ email: "a@b.com" })), "ok");
});
