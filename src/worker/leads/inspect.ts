import { fetchBlobHead } from "../blob";
import {
	type HeaderValidation,
	parseCsvHeader,
	validateHeaders,
} from "./header";

export async function inspectLeadCsvHeader(
	fileUrl: string,
): Promise<HeaderValidation> {
	const head = await fetchBlobHead(fileUrl);
	const header = parseCsvHeader(head);
	return validateHeaders(header);
}
