import type { CampaignStepMetadata } from "@db/schema/campaign";
import {
	ensureStep,
	markStepCompleted,
	markStepFailed,
	markStepProcessing,
} from "../repo/steps";

export async function ensurePromptGenStep(campaignId: string): Promise<void> {
	await ensureStep(campaignId, "prompt_gen");
}

export async function startPromptGenStep(campaignId: string): Promise<void> {
	await markStepProcessing(campaignId, "prompt_gen");
}

export async function completePromptGenStep(
	campaignId: string,
	metadata: Partial<CampaignStepMetadata> = {},
): Promise<void> {
	await markStepCompleted(
		campaignId,
		"prompt_gen",
		{
			total: 2,
			processed: 2,
			passed: 2,
		},
		metadata,
	);
}

export async function failPromptGenStep(
	campaignId: string,
	message: string,
): Promise<void> {
	await markStepFailed(campaignId, "prompt_gen", message);
}
