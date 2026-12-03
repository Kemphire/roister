import { fetchBlobHead } from "../blob.js";
import {
	type HeaderValidation,
	parseCsvHeader,
	validateHeaders,
} from "./header.js";

export async function inspectLeadCsvHeader(
	fileUrl: string,
): Promise<HeaderValidation> {
	const head = await fetchBlobHead(fileUrl);
	const header = parseCsvHeader(head);
	return validateHeaders(header);
}
