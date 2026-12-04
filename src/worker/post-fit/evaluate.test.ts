import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluatePostFitLead, type PostFitEvaluation } from "./evaluate";

function verdict(evaluation: PostFitEvaluation): PostFitEvaluation["verdict"] {
	return evaluation.verdict;
}

function reason(evaluation: PostFitEvaluation): string {
	if (evaluation.verdict === "ok") {
		throw new Error("expected a non-ok verdict");
	}
	return evaluation.reason;
}

test("personal provider is dropped when there is no website", () => {
	const result = evaluatePostFitLead({
		email: "jane@gmail.com",
		companyWebsite: "",
	});

	assert.equal(result.verdict, "personal_email");
});

test("personal provider is dropped when the company domain differs", () => {
	const result = evaluatePostFitLead({
		email: "jane@gmail.com",
		companyWebsite: "acme.com",
	});

	assert.equal(result.verdict, "personal_email");
});

test("personal provider is kept when the company domain equals the email domain", () => {
	const result = evaluatePostFitLead({
		email: "jane@gmail.com",
		companyWebsite: "gmail.com",
	});

	assert.equal(result.verdict, "ok");
});

test("domain mismatch is reported", () => {
	const result = evaluatePostFitLead({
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
			evaluatePostFitLead({
				email: "john@acme.com",
				companyWebsite: "acme.com",
			}),
		),
		"ok",
	);
	assert.equal(
		verdict(
			evaluatePostFitLead({ email: "pat@acme.io", companyWebsite: "acme.com" }),
		),
		"ok",
	);
});

test("unparseable website skips the domain check", () => {
	assert.equal(
		verdict(
			evaluatePostFitLead({ email: "a@b.com", companyWebsite: "not a url" }),
		),
		"ok",
	);
});

test("a missing website means no domain check at all", () => {
	assert.equal(verdict(evaluatePostFitLead({ email: "a@b.com" })), "ok");
});
