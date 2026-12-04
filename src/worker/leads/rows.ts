import { type DBExecutor, db } from "@db";
import {
	type LeadInput,
	type LeadStepResultInput,
	leadStepResults,
	leadsTable,
} from "@db/schema/leads";
import { fetchBlobBytes } from "@worker/blob";
import { parse } from "csv-parse/sync";
import { and, count, eq, isNull } from "drizzle-orm";
import { type RequiredColumn, validateHeaders } from "./header";

export type RowCounts = { total: number; dropped: number; passed: number };

export type ImportRowsResult = {
	counts: RowCounts;
	droppedReasons: Record<string, number>;
};

const COLUMN_LIMITS: Record<RequiredColumn, number> = {
	email: 1024,
	fullname: 1024,
	firstname: 1024,
	lastname: 1024,
	title: 255,
	organization: 255,
};

export type RowClassification =
	| {
			ok: true;
			fullName: string;
			firstName: string;
			lastName: string;
			title: string;
			organization: string;
			email: string;
			extra: Record<string, string>;
	  }
	| { ok: false; missing: RequiredColumn[]; tooLong: RequiredColumn[] };

function coerceCell(cell: unknown): string {
	if (typeof cell === "string") return cell.trim();
	if (cell === null || cell === undefined) return "";
	return String(cell).trim();
}

/** Pure row classifier — unit-testable, no DB/blob access. */
export function classifyRow(input: {
	row: unknown[];
	header: string[];
	columns: Record<RequiredColumn, number>;
}): RowClassification {
	const { row, header, columns } = input;

	const values = {} as Record<RequiredColumn, string>;
	const missing: RequiredColumn[] = [];
	const tooLong: RequiredColumn[] = [];

	for (const column of Object.keys(columns) as RequiredColumn[]) {
		const value = coerceCell(row[columns[column]]);
		values[column] = value;

		if (value === "") {
			missing.push(column);
		} else if (value.length > COLUMN_LIMITS[column]) {
			tooLong.push(column);
		}
	}

	if (missing.length > 0 || tooLong.length > 0) {
		return { ok: false, missing, tooLong };
	}

	const requiredIndexes = new Set(Object.values(columns).map((index) => index));
	const extra: Record<string, string> = {};

	header.forEach((original, index) => {
		const normalized = original
			.replace(/^\uFEFF/, "")
			.trim()
			.toLowerCase()
			.replace(/[^a-z0-9]/g, "");
		if (normalized.length === 0) return;
		if (requiredIndexes.has(index)) return;

		// If the same header text appears twice, the last occurrence wins.
		extra[original] = coerceCell(row[index]);
	});

	return {
		ok: true,
		fullName: values.fullname,
		firstName: values.firstname,
		lastName: values.lastname,
		title: values.title,
		organization: values.organization,
		email: values.email,
		extra,
	};
}

const BATCH_SIZE = 500;

/** Streams the CSV, inserts leads + drop records, one transaction. */
export async function importLeadRows(input: {
	campaignId: string;
	fileUrl: string;
}): Promise<ImportRowsResult> {
	const bytes = await fetchBlobBytes(input.fileUrl);
	const text = new TextDecoder().decode(bytes);

	const records = parse(text, {
		bom: true,
		skip_empty_lines: true,
		relax_column_count: true,
		relax_quotes: true,
	}) as unknown[][];

	const firstRecord = records[0];
	if (!firstRecord || firstRecord.length === 0) {
		throw new Error("CSV is empty: no header row found");
	}
	const header = firstRecord as string[];

	const validation = validateHeaders(header);
	if (!validation.ok) {
		throw new Error(
			`CSV is missing required columns: ${validation.missing.join(", ")}`,
		);
	}
	const { columns } = validation;

	const dataRows = records.slice(1);
	const droppedReasons: Record<string, number> = {};
	let passed = 0;
	let dropped = 0;

	const leadBatch: LeadInput[] = [];
	const dropBatch: LeadStepResultInput[] = [];

	const flush = async (tx: DBExecutor) => {
		if (leadBatch.length > 0) {
			await tx.insert(leadsTable).values(leadBatch);
			leadBatch.length = 0;
		}
		if (dropBatch.length > 0) {
			await tx.insert(leadStepResults).values(dropBatch);
			dropBatch.length = 0;
		}
	};

	if (dataRows.length === 0) {
		return { counts: { total: 0, dropped: 0, passed: 0 }, droppedReasons };
	}

	await db.transaction(async (tx) => {
		for (const [dataIndex, row] of dataRows.entries()) {
			const csvRow = dataIndex + 1;
			const classification = classifyRow({ row, header, columns });

			if (classification.ok) {
				passed += 1;
				leadBatch.push({
					campaignId: input.campaignId,
					rowNum: passed,
					fullName: classification.fullName,
					firstName: classification.firstName,
					lastName: classification.lastName,
					title: classification.title,
					organization: classification.organization,
					email: classification.email,
					status: "pending",
					metadata:
						Object.keys(classification.extra).length > 0
							? { extra: classification.extra }
							: {},
				});
			} else {
				dropped += 1;

				const reasons: string[] = [];
				if (classification.missing.length > 0) {
					reasons.push(`missing: ${classification.missing.join(", ")}`);
					for (const column of classification.missing) {
						const key = `missing_${column}`;
						droppedReasons[key] = (droppedReasons[key] ?? 0) + 1;
					}
				}
				if (classification.tooLong.length > 0) {
					reasons.push(`too long: ${classification.tooLong.join(", ")}`);
					for (const column of classification.tooLong) {
						const key = `too_long_${column}`;
						droppedReasons[key] = (droppedReasons[key] ?? 0) + 1;
					}
				}

				const details: {
					csvRow: number;
					missing?: string[];
					tooLong?: string[];
				} = { csvRow };
				if (classification.missing.length > 0) {
					details.missing = classification.missing;
				}
				if (classification.tooLong.length > 0) {
					details.tooLong = classification.tooLong;
				}

				dropBatch.push({
					campaignId: input.campaignId,
					leadId: null,
					stepKey: "import",
					status: "dropped",
					verdict: "malformed",
					reason: reasons.join("; "),
					details,
					processedAt: new Date(),
				});
			}

			if (leadBatch.length >= BATCH_SIZE || dropBatch.length >= BATCH_SIZE) {
				await flush(tx);
			}
		}

		await flush(tx);
	});

	return {
		counts: { total: dataRows.length, dropped, passed },
		droppedReasons,
	};
}

/** Counts already-imported leads + import drops for a campaign (crash-recovery aid). */
export async function getExistingImportCounts(
	campaignId: string,
): Promise<RowCounts | undefined> {
	const [leadsCount] = await db
		.select({ value: count() })
		.from(leadsTable)
		.where(
			and(eq(leadsTable.campaignId, campaignId), isNull(leadsTable.deletedAt)),
		);
	const [dropsCount] = await db
		.select({ value: count() })
		.from(leadStepResults)
		.where(
			and(
				eq(leadStepResults.campaignId, campaignId),
				eq(leadStepResults.stepKey, "import"),
				eq(leadStepResults.status, "dropped"),
			),
		);

	const passed = Number(leadsCount?.value ?? 0);
	const dropped = Number(dropsCount?.value ?? 0);

	if (passed === 0 && dropped === 0) return undefined;

	return { total: passed + dropped, dropped, passed };
}
