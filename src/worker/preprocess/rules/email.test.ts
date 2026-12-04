import assert from "node:assert/strict";
import { test } from "node:test";
import {
	getEmailDomain,
	isPersonalEmail,
	isValidEmailFormat,
	normalizeEmail,
	PUBLIC_EMAIL_PROVIDERS,
} from "./email";

test("PUBLIC_EMAIL_PROVIDERS contains exactly the expected domains", () => {
	assert.deepEqual(
		[...PUBLIC_EMAIL_PROVIDERS],
		[
			"gmail.com",
			"googlemail.com",
			"yahoo.com",
			"ymail.com",
			"hotmail.com",
			"outlook.com",
			"live.com",
			"msn.com",
			"icloud.com",
			"me.com",
			"aol.com",
			"protonmail.com",
			"proton.me",
		],
	);
});

test("normalizeEmail trims and lowercases", () => {
	assert.equal(normalizeEmail("  Jane@ACME.com  "), "jane@acme.com");
	assert.equal(normalizeEmail("A@B.COM"), "a@b.com");
});

test("isValidEmailFormat accepts reasonable addresses", () => {
	assert.equal(isValidEmailFormat("jane@acme.com"), true);
	assert.equal(isValidEmailFormat("jane.doe+tag@sub.acme.co.uk"), true);
	assert.equal(isValidEmailFormat("a@b.c"), true);
});

test("isValidEmailFormat rejects malformed addresses", () => {
	assert.equal(isValidEmailFormat(""), false);
	assert.equal(isValidEmailFormat("bad-email"), false);
	assert.equal(isValidEmailFormat("@acme.com"), false);
	assert.equal(isValidEmailFormat("jane@"), false);
	assert.equal(isValidEmailFormat("jane acme.com"), false);
	assert.equal(isValidEmailFormat("jane@acme com"), false);
	assert.equal(isValidEmailFormat("jane@@acme.com"), false);
	assert.equal(isValidEmailFormat("jane@acme..com"), false);
	assert.equal(isValidEmailFormat("jane@acme."), false);
	assert.equal(isValidEmailFormat("jane@acmecom"), false);
	assert.equal(isValidEmailFormat("jane@.com"), false);
});

test("getEmailDomain returns the lowercase domain", () => {
	assert.equal(getEmailDomain("Jane@Sub.ACME.com"), "sub.acme.com");
	assert.equal(getEmailDomain("jane@acme.com"), "acme.com");
});

test("getEmailDomain returns undefined for malformed input", () => {
	assert.equal(getEmailDomain("bad-email"), undefined);
	assert.equal(getEmailDomain("jane@"), undefined);
	assert.equal(getEmailDomain(""), undefined);
	assert.equal(getEmailDomain("jane@acme"), undefined);
});

test("isPersonalEmail matches public providers exactly", () => {
	assert.equal(isPersonalEmail("jane@gmail.com"), true);
	assert.equal(isPersonalEmail("jane@GMAIL.COM"), true);
	assert.equal(isPersonalEmail("jane@proton.me"), true);
	assert.equal(isPersonalEmail("jane@notgmail.com"), false);
	assert.equal(isPersonalEmail("jane@acme.com"), false);
	assert.equal(isPersonalEmail("bad-email"), false);
});
