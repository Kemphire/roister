import { head, rename } from "@vercel/blob";

export type PromotedLeadCsv = {
	pathname: string;
	url: string;
};

export async function promoteLeadCsv(input: {
	campaignId: string;
	leadDocId: string;
	sourceKey: string;
}): Promise<PromotedLeadCsv> {
	const { campaignId, leadDocId, sourceKey } = input;

	const finalKey = `campaigns/${campaignId}/leadcsv/${leadDocId}.csv`;

	try {
		return await rename(sourceKey, finalKey, {
			access: "public",
			contentType: "text/csv",
			addRandomSuffix: false,
			allowOverwrite: true,
		});
	} catch (error) {
		// A previous attempt may have already renamed the blob (crash between
		// the rename and marking the doc parsed). If the final blob exists,
		// treat it as promoted; otherwise surface the original rename error.
		try {
			const existing = await head(finalKey);
			return { pathname: existing.pathname, url: existing.url };
		} catch {
			throw error;
		}
	}
}
