import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateLead, type PreprocessEvaluation } from "./pipeline";

function reason(evaluation: PreprocessEvaluation): string {
	if (evaluation.verdict === "ok") {
		throw new Error("expected a non-ok verdict");
	}
	return evaluation.reason;
}

test("malformed email short-circuits first", () => {
	const result = evaluateLead({ email: "bad-email" });

	assert.equal(result.verdict, "malformed");
	assert.equal(reason(result), "invalid email format");
});

test("duplicate email is detected case-insensitively against seen emails", () => {
	const result = evaluateLead({ email: "a@b.com" }, ["A@B.com"]);

	assert.equal(result.verdict, "duplicate");
	assert.equal(reason(result), "duplicate email address");
});

test("personal and mismatched domains are ok here (post_fit_check drops them)", () => {
	assert.equal(evaluateLead({ email: "jane@gmail.com" }).verdict, "ok");
	assert.equal(evaluateLead({ email: "lee@otherco.co" }).verdict, "ok");
});
