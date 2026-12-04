import type { LeadDocMetadata } from "@db/schema/docs";
import { updateLeadDoc } from "../repo/docs";
import type { RequiredColumn } from "./header";
import type { RowCounts } from "./rows";

export async function markLeadDocProcessing(id: string): Promise<void> {
	await updateLeadDoc(id, { status: "processing" });
}

export async function markLeadDocHeaderInvalid(input: {
	id: string;
	metadata: LeadDocMetadata;
	missing: RequiredColumn[];
	detected: Record<string, string>;
}): Promise<void> {
	const { id, metadata, missing, detected } = input;

	await updateLeadDoc(id, {
		status: "failed",
		metadata: {
			...metadata,
			error: `CSV is missing required columns: ${missing.join(", ")}`,
			missingColumns: missing,
			detectedColumns: detected,
			validatedAt: new Date().toISOString(),
		},
		updatedAt: new Date(),
	});
}

export async function markLeadDocParsed(input: {
	id: string;
	metadata: LeadDocMetadata;
	fileKey: string;
	fileUrl: string;
	detected: Record<string, string>;
	rowCounts?: RowCounts;
}): Promise<void> {
	const { id, metadata, fileKey, fileUrl, detected, rowCounts } = input;
	const { error: _previousError, ...cleanMetadata } = metadata;

	await updateLeadDoc(id, {
		fileKey,
		status: "parsed",
		metadata: {
			...cleanMetadata,
			fileUrl,
			detectedColumns: detected,
			validatedAt: new Date().toISOString(),
			...(rowCounts ? { rowCounts } : {}),
		},
		updatedAt: new Date(),
	});
}

export async function markLeadDocFailed(input: {
	id: string;
	metadata: LeadDocMetadata;
	message: string;
}): Promise<void> {
	const { id, metadata, message } = input;

	await updateLeadDoc(id, {
		status: "failed",
		metadata: { ...metadata, error: message },
		updatedAt: new Date(),
	});
}
