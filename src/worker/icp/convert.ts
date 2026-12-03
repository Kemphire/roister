import { extractText, getDocumentProxy } from "unpdf";

export class NoExtractableTextError extends Error {
	constructor(message = "PDF contains no extractable text") {
		super(message);
		this.name = "NoExtractableTextError";
	}
}

export type IcpConversion = {
	markdown: string;
	pageCount: number;
	charCount: number;
};

export async function convertPdfToMarkdown(
	bytes: Uint8Array,
): Promise<IcpConversion> {
	const pdf = await getDocumentProxy(bytes);
	const { totalPages, text } = await extractText(pdf, { mergePages: false });

	const pages = text.map((page) => page ?? "");
	const hasText = pages.some((page) => page.replace(/\s+/g, "").length > 0);
	if (!hasText) throw new NoExtractableTextError();

	const markdown = pages
		.map((page, index) => `## Page ${index + 1}\n\n${page.trim()}`)
		.join("\n\n---\n\n");

	return {
		markdown,
		pageCount: totalPages,
		charCount: markdown.length,
	};
}
