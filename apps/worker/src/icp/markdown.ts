import { fetchBlobBytes, putMarkdown } from "../blob.js";
import { convertPdfToMarkdown, type IcpConversion } from "./convert.js";

export type StoredIcpMarkdown = IcpConversion & {
	blob: Awaited<ReturnType<typeof putMarkdown>>;
};

export async function convertAndStoreIcpMarkdown(input: {
	campaignId: string;
	icpDocId: string;
	pdfUrl: string;
}): Promise<StoredIcpMarkdown> {
	const { campaignId, icpDocId, pdfUrl } = input;

	const bytes = await fetchBlobBytes(pdfUrl);
	const conversion = await convertPdfToMarkdown(bytes);
	const blob = await putMarkdown(
		`campaigns/${campaignId}/icps/${icpDocId}.md`,
		conversion.markdown,
	);

	return { ...conversion, blob };
}
