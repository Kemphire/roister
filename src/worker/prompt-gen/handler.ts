import { generateFitPrompts } from "@ai/generate-prompts";
import type { PromptGenJob } from "@server/lib/queue/types";
import { fetchBlobBytes } from "../blob";
import { triggerCompanyFit } from "../fit/fanout";
import { logger } from "../logger";
import { getIcpDoc } from "../repo/docs";
import { hasActivePrompts, saveActivePrompts } from "../repo/prompts";
import {
	completePromptGenStep,
	ensurePromptGenStep,
	failPromptGenStep,
	startPromptGenStep,
} from "./step-state";

export class MissingIcpMarkdownError extends Error {
	constructor(message = "icp doc has no markdown url") {
		super(message);
		this.name = "MissingIcpMarkdownError";
	}
}

export async function handlePromptGen(job: PromptGenJob): Promise<void> {
	const { campaignId, icpDocId } = job;

	await ensurePromptGenStep(campaignId);

	// Redelivery (or a crash between prompt save and step completion): prompts
	// already exist, so just make sure the step is completed and skip the LLM.
	if (await hasActivePrompts(campaignId)) {
		await completePromptGenStep(campaignId);
		logger.info({ campaignId, icpDocId }, "prompts already generated");
		// prompt_gen done → company_fit once preprocessing is done too.
		return void (await triggerCompanyFit(campaignId));
	}

	await startPromptGenStep(campaignId);

	try {
		const doc = await getIcpDoc(icpDocId);
		if (!doc) throw new Error(`icp doc not found: ${icpDocId}`);
		if (doc.status !== "parsed") {
			throw new Error(
				`icp doc ${icpDocId} is not parsed (status: ${doc.status})`,
			);
		}

		const mdUrl = doc.metadata?.mdUrl;
		if (!mdUrl) throw new MissingIcpMarkdownError();

		const bytes = await fetchBlobBytes(mdUrl);
		const markdown = new TextDecoder().decode(bytes);

		const result = await generateFitPrompts({ markdown });

		await saveActivePrompts({
			campaignId,
			companyFitPrompt: result.companyFitPrompt,
			titleFitPrompt: result.titleFitPrompt,
		});

		await completePromptGenStep(campaignId, {
			model: result.usage.model,
			usage: {
				inputTokens: result.usage.inputTokens,
				outputTokens: result.usage.outputTokens,
				totalTokens: result.usage.totalTokens,
			},
			costUsd: result.usage.costUsd,
			durationMs: result.usage.durationMs,
		});

		// prompt_gen done → company_fit once preprocessing is done too.
		await triggerCompanyFit(campaignId);

		logger.info(
			{
				campaignId,
				icpDocId,
				model: result.usage.model,
				usage: result.usage,
			},
			"prompts generated",
		);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);

		try {
			await failPromptGenStep(campaignId, message);
		} catch (stepError) {
			logger.error(
				{ campaignId, err: stepError },
				"failed to mark prompt gen step as failed",
			);
		}

		logger.error({ campaignId, icpDocId, err: error }, "prompt gen failed");
		throw error;
	}
}
