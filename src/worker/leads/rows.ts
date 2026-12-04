import { type DBExecutor, db } from "@db";
import {
	type LeadMetadata,
	leadStepResults,
	leadsTable,
} from "@db/schema/leads";
import { fetchBlobBytes } from "@worker/blob";
import { and, count, eq, isNull, sql } from "drizzle-orm";
import pl, { type DataFrame, type Expr } from "nodejs-polars";
import {
	normalizeHeader,
	REQUIRED_COLUMNS,
	type RequiredColumn,
	validateHeaders,
} from "./header";
import type { PromotedLeadCsv } from "./promote";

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

export type OkRow = {
	/** 0-based data-row index in the CSV (header row excluded). */
	idx: number;
	email: string;
	fullName: string;
	firstName: string;
	lastName: string;
	title: string;
	organization: string;
	extra: Record<string, string>;
};

export type DroppedRow = {
	/** 0-based data-row index in the CSV (header row excluded). */
	idx: number;
	missing: RequiredColumn[];
	tooLong: RequiredColumn[];
};

export type ClassifiedRows = {
	ok: OkRow[];
	dropped: DroppedRow[];
};

/**
 * Polars renames duplicate header texts to `<name>_duplicated_<n>`;
 * recover the original header text from the mangled name.
 */
function originalHeaderName(name: string): string {
	return name.replace(/_duplicated_\d+$/, "");
}

const ROW_INDEX_COLUMN = "__rowIdx";

type ClassifyRecord = Record<string, string | null> & {
	[ROW_INDEX_COLUMN]: number;
};

/**
 * Pure row classifier over a polars frame — unit-testable, no DB/blob access.
 *
 * Splits the frame into passing and dropped rows, preserving original order
 * and carrying each row's 0-based data-row index. Required columns must
 * already be resolvable via `columns` (index per canonical name, as produced
 * by `validateHeaders`).
 */
export function classifyRows(input: {
	df: DataFrame;
	columns: Record<RequiredColumn, number>;
}): ClassifiedRows {
	const { df, columns } = input;
	const polarsNames = df.columns;

	// Rename the required columns to their canonical names. validateHeaders
	// resolves each required column to its first occurrence, whose polars name
	// is unmangled by definition.
	const rename: Record<string, string> = {};
	for (const column of REQUIRED_COLUMNS) {
		rename[polarsNames[columns[column]]] = column;
	}
	const renamed = df.rename(rename);

	// Extra columns: every non-required column. The key is the original header
	// text; when the same header text appears twice, the last occurrence wins.
	const requiredIndexes = new Set(Object.values(columns));
	const originalNames = polarsNames.map(originalHeaderName);
	const extraIndexes = polarsNames
		.map((_, index) => index)
		.filter(
			(index) =>
				!requiredIndexes.has(index) &&
				normalizeHeader(originalNames[index]).length > 0,
		);

	// Trim every column once: required columns feed the missing/too-long
	// masks, extra columns are reported trimmed (coerceCell semantics).
	const trimmed = renamed.withColumns(
		...renamed.columns.map((name) =>
			pl.col(name).str.lstrip().str.rstrip().alias(name),
		),
	);
	const withIdx = trimmed.withColumn(
		pl.intRange(pl.len()).alias(ROW_INDEX_COLUMN),
	);

	// Missing = null or empty string after trimming; too long = over the
	// varchar limit. lengths() counts characters (null only for null values,
	// which are already excluded by the missing mask).
	let okMask = pl.lit(true) as Expr;
	for (const column of REQUIRED_COLUMNS) {
		const col = pl.col(column);
		const missing = col.isNull().or(col.eq(pl.lit("")));
		okMask = okMask.and(
			missing
				.not()
				.and(col.str.lengths().gt(pl.lit(COLUMN_LIMITS[column])).not()),
		);
	}

	const okRecords = withIdx
		.filter(okMask)
		.toRecords() as unknown as ClassifyRecord[];
	const droppedRecords = withIdx
		.filter(okMask.not())
		.toRecords() as unknown as ClassifyRecord[];

	const ok = okRecords.map((record) => {
		const extra: Record<string, string> = {};
		for (const index of extraIndexes) {
			extra[originalNames[index]] = record[polarsNames[index]] ?? "";
		}

		return {
			idx: record[ROW_INDEX_COLUMN],
			email: record.email ?? "",
			fullName: record.fullname ?? "",
			firstName: record.firstname ?? "",
			lastName: record.lastname ?? "",
			title: record.title ?? "",
			organization: record.organization ?? "",
			extra,
		};
	});

	// Dropped rows are re-derived in JS so the reason lists match the
	// historical per-row classification exactly.
	const dropped = droppedRecords.map((record) => {
		const missing: RequiredColumn[] = [];
		const tooLong: RequiredColumn[] = [];

		for (const column of REQUIRED_COLUMNS) {
			const value = record[column] ?? "";
			if (value === "") {
				missing.push(column);
			} else if (value.length > COLUMN_LIMITS[column]) {
				tooLong.push(column);
			}
		}

		return { idx: record[ROW_INDEX_COLUMN], missing, tooLong };
	});

	return { ok, dropped };
}

type LeadInsertRow = {
	campaignId: string;
	rowNum: number;
	fullName: string;
	firstName: string;
	lastName: string;
	title: string;
	organization: string;
	email: string;
	status: "pending";
	metadata: LeadMetadata;
};

type DropInsertRow = {
	campaignId: string;
	leadId: string | null;
	stepKey: "import";
	status: "dropped";
	verdict: "malformed";
	reason: string;
	details: {
		csvRow: number;
		missing?: string[];
		tooLong?: string[];
	};
	processedAt: Date;
};

/** Bulk insert via jsonb_to_recordset — one bound param, no param ceiling.
 * The recordset column names are quoted camelCase and must match the JSON
 * keys exactly (jsonb_to_recordset key matching is case-sensitive). */
function insertLeads(tx: DBExecutor, rows: LeadInsertRow[]) {
	return tx.execute(sql`
		insert into "leads"
			("rowNum", "campaignId", "fullName", "firstName", "lastName", "title", "organization", "email", "status", "metadata")
		select
			x."rowNum"::int,
			x."campaignId"::uuid,
			x."fullName"::text,
			x."firstName"::text,
			x."lastName"::text,
			x."title"::text,
			x."organization"::text,
			x."email"::text,
			x."status"::text,
			x."metadata"::jsonb
		from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as x (
			"rowNum" int,
			"campaignId" uuid,
			"fullName" text,
			"firstName" text,
			"lastName" text,
			"title" text,
			"organization" text,
			"email" text,
			"status" text,
			"metadata" jsonb
		)
	`);
}

/** Bulk insert via jsonb_to_recordset — one bound param, no param ceiling.
 * The recordset column names are quoted camelCase and must match the JSON
 * keys exactly (jsonb_to_recordset key matching is case-sensitive). */
function insertDrops(tx: DBExecutor, rows: DropInsertRow[]) {
	return tx.execute(sql`
		insert into "lead_step_results"
			("campaignId", "leadId", "stepKey", "status", "verdict", "reason", "details", "processedAt")
		select
			x."campaignId"::uuid,
			x."leadId"::uuid,
			x."stepKey"::text::campaign_steps_enum,
			x."status"::text::lead_step_status,
			x."verdict"::text,
			x."reason"::text,
			x."details"::jsonb,
			x."processedAt"::timestamp
		from jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as x (
			"campaignId" uuid,
			"leadId" uuid,
			"stepKey" text,
			"status" text,
			"verdict" text,
			"reason" text,
			"details" jsonb,
			"processedAt" timestamp
		)
	`);
}

/** Reads the CSV via polars, classifies rows, inserts leads + drops in one transaction. */
export async function importLeadRows(input: {
	campaignId: string;
	fileUrl: string;
	startPromote?: () => Promise<PromotedLeadCsv>;
}): Promise<ImportRowsResult & { promoted?: PromotedLeadCsv }> {
	const bytes = await fetchBlobBytes(input.fileUrl);

	let df: DataFrame;
	try {
		df = pl.readCSV(Buffer.from(bytes), {
			inferSchemaLength: 0,
			truncateRaggedLines: true,
		});
	} catch (error) {
		// Polars rejects a completely empty CSV; keep the historical message.
		if (error instanceof Error && /empty CSV/.test(error.message)) {
			throw new Error("CSV is empty: no header row found");
		}
		throw error;
	}

	// Polars mangles duplicate header names; unmangle before validation so
	// alias matching matches the header row as written.
	const header = df.columns.map(originalHeaderName);
	const validation = validateHeaders(header);
	if (!validation.ok) {
		throw new Error(
			`CSV is missing required columns: ${validation.missing.join(", ")}`,
		);
	}
	const { columns } = validation;

	const classified = classifyRows({ df, columns });
	const total = classified.ok.length + classified.dropped.length;

	const droppedReasons: Record<string, number> = {};
	for (const row of classified.dropped) {
		for (const column of row.missing) {
			const key = `missing_${column}`;
			droppedReasons[key] = (droppedReasons[key] ?? 0) + 1;
		}
		for (const column of row.tooLong) {
			const key = `too_long_${column}`;
			droppedReasons[key] = (droppedReasons[key] ?? 0) + 1;
		}
	}

	if (total === 0) {
		return { counts: { total: 0, dropped: 0, passed: 0 }, droppedReasons };
	}

	const processedAt = new Date();

	// rowNum is a sequential counter over the passing rows in file order.
	const leadRows: LeadInsertRow[] = classified.ok.map((row, position) => ({
		campaignId: input.campaignId,
		rowNum: position + 1,
		fullName: row.fullName,
		firstName: row.firstName,
		lastName: row.lastName,
		title: row.title,
		organization: row.organization,
		email: row.email,
		status: "pending",
		metadata: Object.keys(row.extra).length > 0 ? { extra: row.extra } : {},
	}));

	const dropRows: DropInsertRow[] = classified.dropped.map((row) => {
		const reasons: string[] = [];
		const details: DropInsertRow["details"] = { csvRow: row.idx + 1 };

		if (row.missing.length > 0) {
			reasons.push(`missing: ${row.missing.join(", ")}`);
			details.missing = row.missing;
		}
		if (row.tooLong.length > 0) {
			reasons.push(`too long: ${row.tooLong.join(", ")}`);
			details.tooLong = row.tooLong;
		}

		return {
			campaignId: input.campaignId,
			leadId: null,
			stepKey: "import",
			status: "dropped",
			verdict: "malformed",
			reason: reasons.join("; "),
			details,
			processedAt,
		};
	});

	// Kick off the blob promotion concurrently with the inserts. Classification
	// is done at this point, so nothing the closure reads can change anymore.
	let promotePromise: Promise<PromotedLeadCsv> | undefined;
	if (input.startPromote) {
		promotePromise = input.startPromote();
		// The rejection is observed when awaited below; this only guards the
		// window before that (e.g. when the transaction throws).
		promotePromise.catch(() => undefined);
	}

	if (leadRows.length > 0 || dropRows.length > 0) {
		await db.transaction(async (tx) => {
			if (leadRows.length > 0) await insertLeads(tx, leadRows);
			if (dropRows.length > 0) await insertDrops(tx, dropRows);
		});
	}

	const promoted = promotePromise ? await promotePromise : undefined;

	return {
		counts: {
			total,
			dropped: classified.dropped.length,
			passed: classified.ok.length,
		},
		droppedReasons,
		...(promoted ? { promoted } : {}),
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
