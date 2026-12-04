import { put } from "@vercel/blob";

export async function fetchBlobBytes(url: string): Promise<Uint8Array> {
	const response = await fetch(url);
	if (!response.ok) {
		throw new Error(
			`failed to fetch blob (${response.status} ${response.statusText}): ${url}`,
		);
	}
	return new Uint8Array(await response.arrayBuffer());
}

export async function fetchBlobHead(
	url: string,
	maxBytes = 256 * 1024,
): Promise<string> {
	const response = await fetch(url, {
		headers: { Range: `bytes=0-${maxBytes - 1}` },
	});

	if (!response.ok) {
		throw new Error(
			`failed to fetch blob head (${response.status} ${response.statusText}): ${url}`,
		);
	}

	// Buffer the response instead of reading a partial stream and cancelling it.
	// Next.js patches server-side fetch, and the reader/cancel path can stall on
	// its wrapped response stream (the full-body fetchBlobBytes path is reliable).
	const bytes = new Uint8Array(await response.arrayBuffer());
	return new TextDecoder().decode(bytes.subarray(0, maxBytes));
}

export async function putMarkdown(pathname: string, markdown: string) {
	return put(pathname, markdown, {
		access: "public",
		contentType: "text/markdown; charset=utf-8",
		addRandomSuffix: false,
		allowOverwrite: true,
	});
}
