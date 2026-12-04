import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanCompanyName, cleanPersonName } from "./clean";

test("cleanPersonName strips one title and keeps the first remaining word", () => {
	assert.equal(cleanPersonName("Dr. Mary Ann"), "Mary");
	assert.equal(cleanPersonName("Prof. John"), "John");
	assert.equal(cleanPersonName("Dr. Jane"), "Jane");
	assert.equal(cleanPersonName("  Dr  Jane  "), "Jane");
});

test("cleanPersonName keeps the whole name when nothing is stripped", () => {
	assert.equal(cleanPersonName("Jane Smith"), "Jane Smith");
	assert.equal(cleanPersonName("Mary"), "Mary");
});

test("cleanPersonName drops symbols and keeps the first remaining word", () => {
	assert.equal(cleanPersonName("Jane 😀 Smith"), "Jane");
	assert.equal(cleanPersonName("✅ Acme ⭐ Corp"), "Acme");
});

test("cleanPersonName keeps a single word even when symbols were stripped", () => {
	assert.equal(cleanPersonName("😀 Mary"), "Mary");
});

test("cleanCompanyName keeps the parenthesized expansion", () => {
	assert.equal(
		cleanCompanyName("TFWW, Inc (TForce Worldwide)"),
		"TForce Worldwide",
	);
	assert.equal(
		cleanCompanyName("Acme Inc (Acme Incorporated)"),
		"Acme Incorporated",
	);
});

test("cleanCompanyName cuts the headline after a separator", () => {
	assert.equal(
		cleanCompanyName("Forceget Supply Chain Logistics - Powered by AI"),
		"Forceget Supply Chain Logistics",
	);
	assert.equal(cleanCompanyName("Acme | Software"), "Acme");
	assert.equal(cleanCompanyName("Acme – Retail"), "Acme");
	assert.equal(cleanCompanyName("Acme — Global"), "Acme");
});

test("cleanCompanyName strips trailing company suffixes", () => {
	assert.equal(cleanCompanyName("Acme Inc"), "Acme");
	assert.equal(cleanCompanyName("Northwind LLC"), "Northwind");
	assert.equal(cleanCompanyName("Example Ltd."), "Example");
	assert.equal(cleanCompanyName("Acme, Inc."), "Acme");
	assert.equal(cleanCompanyName("Foo Pte. Ltd."), "Foo");
	assert.equal(cleanCompanyName("Zenith Co. Ltd."), "Zenith");
	assert.equal(cleanCompanyName("Acme Corporation"), "Acme");
	assert.equal(cleanCompanyName("Berg GmbH"), "Berg");
});

test("cleanCompanyName leaves names without suffixes alone", () => {
	assert.equal(
		cleanCompanyName("John Smith Consulting"),
		"John Smith Consulting",
	);
	assert.equal(cleanCompanyName("Smith & Sons"), "Smith & Sons");
});

test("cleanCompanyName never returns an empty string", () => {
	assert.equal(cleanCompanyName("Inc."), "Inc.");
	assert.equal(cleanCompanyName(""), "");
});
