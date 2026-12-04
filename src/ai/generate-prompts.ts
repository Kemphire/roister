import { valibotSchema } from "@ai-sdk/valibot";
import { generateText, Output } from "ai";
import * as v from "valibot";
import { PROMPT_GEN_MODEL_ID, promptGenModel } from "./client";
import { estimateCostUsd } from "./pricing";

// ICP documents are short; this only guards against pathological inputs.
const MAX_ICP_MARKDOWN_CHARS = 100_000;

const FitPromptsSchema = v.object({
	companyFitPrompt: v.pipe(v.string(), v.nonEmpty()),
	titleFitPrompt: v.pipe(v.string(), v.nonEmpty()),
});

export type FitPrompts = {
	companyFitPrompt: string;
	titleFitPrompt: string;
};

export type FitPromptUsage = {
	model: string;
	inputTokens: number;
	outputTokens: number;
	totalTokens: number;
	costUsd: number;
	durationMs: number;
};

const SYSTEM_PROMPT = `You write lead qualification prompts for an outbound sales pipeline.

You receive an Ideal Customer Profile (ICP) document in markdown. Produce two short, self-contained prompts:

1. companyFitPrompt: used later to judge whether the company a lead works at matches the ICP. It must instruct the judge to evaluate the company's description, industry, employee count, location and other relevant details against the ICP's target industries, company size/segment and geographies, and to answer exactly "fit" or "no_fit".

2. titleFitPrompt: used later to judge whether a lead's job title matches the target decision-makers the ICP defines. It must instruct the judge to evaluate the job title and the seniority/function it implies against the ICP's target roles, and to answer exactly "fit" or "no_fit".

Rules:
- Derive the criteria only from the ICP document. Do not invent criteria.
- State the criteria inline; never reference "the ICP" as a document the judge can read.
- Keep each prompt under 150 words, specific and unambiguous.
- If the ICP does not define something (for example geography), instruct the judge how to treat it instead of guessing silently.`;

export async function generateFitPrompts(input: {
	markdown: string;
}): Promise<FitPrompts & { usage: FitPromptUsage }> {
	const markdown = input.markdown;

	const startedAt = Date.now();
	const result = await generateText({
		model: promptGenModel(),
		output: Output.object({
			name: "fit_prompts",
			schema: valibotSchema(FitPromptsSchema),
		}),
		system: SYSTEM_PROMPT,
		prompt: `<icp>\n${markdown}\n</icp>`,
	});

	const inputTokens = result.usage.inputTokens ?? 0;
	const outputTokens = result.usage.outputTokens ?? 0;

	return {
		...result.output,
		usage: {
			model: PROMPT_GEN_MODEL_ID,
			inputTokens,
			outputTokens,
			totalTokens: result.usage.totalTokens ?? inputTokens + outputTokens,
			costUsd: estimateCostUsd({ inputTokens, outputTokens }),
			durationMs: Date.now() - startedAt,
		},
	};
}
