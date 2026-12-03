import "dotenv/config";
import { handleIcpDoc } from "../src/icp-doc.js";

const icpDocId = process.argv.slice(2).find((arg) => arg !== "--");

if (!icpDocId) {
	console.error("usage: pnpm --filter @roister/worker job:icp -- <icpDocId>");
	process.exit(1);
}

try {
	await handleIcpDoc({
		icpDocId,
		campaignId: "",
		pdfKey: "",
		pdfUrl: "",
	});
	console.log(`[icp-doc] processed ${icpDocId}`);
} catch (error) {
	console.error(`[icp-doc] failed ${icpDocId}`, error);
	process.exit(1);
}
