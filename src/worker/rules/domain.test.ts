import assert from "node:assert/strict";
import { test } from "node:test";
import { domainsMatch, extractCompanyDomain } from "./domain";

test("extractCompanyDomain keeps a bare domain", () => {
	assert.equal(extractCompanyDomain("acme.io"), "acme.io");
	assert.equal(extractCompanyDomain("Acme.IO "), "acme.io");
});

test("extractCompanyDomain strips protocol, www, and path", () => {
	assert.equal(extractCompanyDomain("https://www.acme.io/products"), "acme.io");
	assert.equal(extractCompanyDomain("http://acme.com"), "acme.com");
	assert.equal(
		extractCompanyDomain("https://www.acme.io/products?q=1#top"),
		"acme.io",
	);
	assert.equal(extractCompanyDomain("https://acme.io:8080/x"), "acme.io");
});

test("extractCompanyDomain rejects inputs without a dotted host", () => {
	assert.equal(extractCompanyDomain("not a url"), undefined);
	assert.equal(extractCompanyDomain(""), undefined);
	assert.equal(extractCompanyDomain("   "), undefined);
	assert.equal(extractCompanyDomain("localhost"), undefined);
});

test("domainsMatch passes exact matches", () => {
	assert.equal(domainsMatch("acme.com", "acme.com"), true);
	assert.equal(domainsMatch("acme.com", "ACME.com"), true);
});

test("domainsMatch ignores subdomains and TLD variation", () => {
	assert.equal(domainsMatch("acme.com", "acme.io"), true);
	assert.equal(domainsMatch("sub.acme.com", "acme.io"), true);
	assert.equal(domainsMatch("acme.co.uk", "acme.com"), true);
});

test("domainsMatch rejects unrelated and personal domains", () => {
	assert.equal(domainsMatch("acme.com", "otherco.co"), false);
	assert.equal(domainsMatch("acme.com", "gmail.com"), false);
});

test("domainsMatch rejects empty input", () => {
	assert.equal(domainsMatch("", "acme.com"), false);
	assert.equal(domainsMatch("acme.com", ""), false);
});
