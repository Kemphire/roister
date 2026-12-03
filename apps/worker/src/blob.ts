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

	if (!response.body) return "";

	const reader = response.body.getReader();
	const decoder = new TextDecoder();
	let received = 0;
	let text = "";

	try {
		while (received < maxBytes) {
			const { done, value } = await reader.read();
			if (done) break;
			if (!value) continue;

			const remaining = maxBytes - received;
			const chunk =
				value.byteLength > remaining ? value.subarray(0, remaining) : value;
			received += chunk.byteLength;
			text += decoder.decode(chunk, { stream: true });
		}

		text += decoder.decode();
	} finally {
		await reader.cancel().catch(() => {});
	}

	return text;
}

export async function putMarkdown(pathname: string, markdown: string) {
	return put(pathname, markdown, {
		access: "public",
		contentType: "text/markdown; charset=utf-8",
		addRandomSuffix: false,
		allowOverwrite: true,
	});
}
