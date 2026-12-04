import { parse } from "csv-parse/sync";

export const REQUIRED_COLUMNS = [
	"email",
	"fullname",
	"firstname",
	"lastname",
	"title",
	"organization",
] as const;

export type RequiredColumn = (typeof REQUIRED_COLUMNS)[number];

const COLUMN_ALIASES: Record<RequiredColumn, readonly string[]> = {
	email: ["email", "emailaddress", "mail"],
	fullname: ["fullname", "name"],
	firstname: ["firstname", "givenname"],
	lastname: ["lastname", "surname", "familyname"],
	title: ["title", "jobtitle", "position"],
	organization: ["organization", "organisation", "company", "companyname"],
};

export function normalizeHeader(value: string): string {
	return value
		.replace(/^\uFEFF/, "")
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]/g, "");
}

export function parseCsvHeader(head: string): string[] {
	const records = parse(head, {
		bom: true,
		to: 1,
		skip_empty_lines: true,
		relax_column_count: true,
		relax_quotes: true,
	});

	const [header] = records;
	if (!header || header.length === 0) {
		throw new Error("CSV is empty: no header row found");
	}

	return header;
}

export type HeaderValidation =
	| {
			ok: true;
			columns: Record<RequiredColumn, number>;
			detected: Record<string, string>;
	  }
	| {
			ok: false;
			missing: RequiredColumn[];
			detected: Record<string, string>;
	  };

export function validateHeaders(header: string[]): HeaderValidation {
	const detected: Record<string, string> = {};
	const indexes = new Map<string, number>();

	header.forEach((original, index) => {
		const normalized = normalizeHeader(original);
		if (normalized.length === 0) return;

		if (!(normalized in detected)) detected[normalized] = original;
		if (!indexes.has(normalized)) indexes.set(normalized, index);
	});

	const columns = {} as Record<RequiredColumn, number>;
	const missing: RequiredColumn[] = [];

	for (const column of REQUIRED_COLUMNS) {
		const index = COLUMN_ALIASES[column]
			.map((alias) => indexes.get(alias))
			.find((value) => value !== undefined);

		if (index === undefined) {
			missing.push(column);
		} else {
			columns[column] = index;
		}
	}

	if (missing.length > 0) {
		return { ok: false, missing, detected };
	}

	return { ok: true, columns, detected };
}
