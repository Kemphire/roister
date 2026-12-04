import type { StepCounts } from "../repo/steps";
import {
	ensureStep,
	markStepCompleted,
	markStepFailed,
	markStepProcessing,
} from "../repo/steps";

export async function ensureImportStep(campaignId: string): Promise<void> {
	await ensureStep(campaignId, "import");
}

export async function startImportStep(campaignId: string): Promise<void> {
	await markStepProcessing(campaignId, "import");
}

export async function completeImportStep(
	campaignId: string,
	counts: StepCounts = {},
	droppedReasons?: Record<string, number>,
): Promise<void> {
	await markStepCompleted(
		campaignId,
		"import",
		counts,
		droppedReasons && Object.keys(droppedReasons).length > 0
			? { droppedReasons }
			: undefined,
	);
}

export async function failImportStep(
	campaignId: string,
	message: string,
): Promise<void> {
	await markStepFailed(campaignId, "import", message);
}
