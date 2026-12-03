import {
	ensureStep,
	markStepCompleted,
	markStepFailed,
	markStepProcessing,
} from "../repo/steps.js";

export async function ensureImportStep(campaignId: string): Promise<void> {
	await ensureStep(campaignId, "import");
}

export async function startImportStep(campaignId: string): Promise<void> {
	await markStepProcessing(campaignId, "import");
}

export async function completeImportStep(campaignId: string): Promise<void> {
	await markStepCompleted(campaignId, "import", {
		total: 1,
		processed: 1,
		passed: 1,
	});
}

export async function failImportStep(
	campaignId: string,
	message: string,
): Promise<void> {
	await markStepFailed(campaignId, "import", message);
}
