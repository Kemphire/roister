import type { StepCounts } from "../repo/steps";
import {
	ensureStep,
	markStepCompleted,
	markStepFailed,
	markStepProcessing,
} from "../repo/steps";

export async function ensurePreprocessingStep(
	campaignId: string,
): Promise<void> {
	await ensureStep(campaignId, "preprocessing");
}

export async function startPreprocessingStep(
	campaignId: string,
): Promise<void> {
	await markStepProcessing(campaignId, "preprocessing");
}

export async function completePreprocessingStep(
	campaignId: string,
	counts: StepCounts = {},
	droppedReasons?: Record<string, number>,
): Promise<void> {
	await markStepCompleted(
		campaignId,
		"preprocessing",
		counts,
		droppedReasons && Object.keys(droppedReasons).length > 0
			? { droppedReasons }
			: undefined,
	);
}

export async function failPreprocessingStep(
	campaignId: string,
	message: string,
): Promise<void> {
	await markStepFailed(campaignId, "preprocessing", message);
}
