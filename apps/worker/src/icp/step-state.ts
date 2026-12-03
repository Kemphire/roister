import {
	ensureStep,
	markStepCompleted,
	markStepFailed,
	markStepProcessing,
} from "../repo/steps.js";

export async function ensureIcpParseStep(campaignId: string): Promise<void> {
	await ensureStep(campaignId, "icp_parse");
}

export async function startIcpParseStep(campaignId: string): Promise<void> {
	await markStepProcessing(campaignId, "icp_parse");
}

export async function completeIcpParseStep(
	campaignId: string,
	pageCount: number,
): Promise<void> {
	await markStepCompleted(campaignId, "icp_parse", {
		total: pageCount,
		processed: pageCount,
		passed: 1,
	});
}

export async function failIcpParseStep(
	campaignId: string,
	message: string,
): Promise<void> {
	await markStepFailed(campaignId, "icp_parse", message);
}
