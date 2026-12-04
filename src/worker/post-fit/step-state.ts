import type { StepCounts } from "../repo/steps";
import {
	ensureStep,
	markStepCompleted,
	markStepFailed,
	markStepProcessing,
} from "../repo/steps";

export async function ensurePostFitStep(campaignId: string): Promise<void> {
	await ensureStep(campaignId, "post_fit_check");
}

export async function startPostFitStep(campaignId: string): Promise<void> {
	await markStepProcessing(campaignId, "post_fit_check");
}

export async function completePostFitStep(
	campaignId: string,
	counts: StepCounts = {},
	droppedReasons?: Record<string, number>,
): Promise<void> {
	await markStepCompleted(
		campaignId,
		"post_fit_check",
		counts,
		droppedReasons && Object.keys(droppedReasons).length > 0
			? { droppedReasons }
			: undefined,
	);
}

export async function failPostFitStep(
	campaignId: string,
	message: string,
): Promise<void> {
	await markStepFailed(campaignId, "post_fit_check", message);
}
