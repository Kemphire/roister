import { rename } from "@vercel/blob";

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

	return rename(sourceKey, `campaigns/${campaignId}/leadcsv/${leadDocId}.csv`, {
		access: "public",
		contentType: "text/csv",
		addRandomSuffix: false,
		allowOverwrite: true,
	});
}
