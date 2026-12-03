import type { IcpDocMetadata } from "@roister/server/src/db/schema/docs.js";
import { updateIcpDoc } from "../repo/docs.js";

export async function markIcpDocProcessing(id: string): Promise<void> {
	await updateIcpDoc(id, { status: "processing" });
}

export async function markIcpDocParsed(input: {
	id: string;
	metadata: IcpDocMetadata;
	pdfKey?: string | null;
	mdKey: string;
	pdfUrl: string;
	mdUrl: string;
	pageCount: number;
	charCount: number;
}): Promise<void> {
	const { id, metadata, pdfKey, mdKey, pdfUrl, mdUrl, pageCount, charCount } =
		input;
	const { error: _previousError, ...cleanMetadata } = metadata;

	await updateIcpDoc(id, {
		pdfKey,
		mdKey,
		status: "parsed",
		metadata: {
			...cleanMetadata,
			pdfUrl,
			mdUrl,
			pageCount,
			charCount,
		},
		updatedAt: new Date(),
	});
}

export async function markIcpDocFailed(input: {
	id: string;
	metadata: IcpDocMetadata;
	message: string;
}): Promise<void> {
	const { id, metadata, message } = input;

	await updateIcpDoc(id, {
		status: "failed",
		metadata: { ...metadata, error: message },
		updatedAt: new Date(),
	});
}
