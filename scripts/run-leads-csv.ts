import "dotenv/config";
import { handleLeadsCsv } from "../src/worker/leads-csv";

const leadDocId = process.argv.slice(2).find((arg) => arg !== "--");

if (!leadDocId) {
	console.error("usage: pnpm job:leads -- <leadDocId>");
	process.exit(1);
}

try {
	await handleLeadsCsv({
		leadDocId,
		campaignId: "",
		fileKey: "",
		fileUrl: "",
	});
	console.log(`[leads-csv] processed ${leadDocId}`);
} catch (error) {
	console.error(`[leads-csv] failed ${leadDocId}`, error);
	process.exit(1);
}
