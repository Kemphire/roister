// gemini-3.5-flash-lite standard tier pricing, USD per 1M tokens.
// https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite
// Output price includes thinking tokens.
export const PROMPT_GEN_INPUT_USD_PER_1M = 0.3;
export const PROMPT_GEN_OUTPUT_USD_PER_1M = 2.5;

export function estimateCostUsd(input: {
	inputTokens: number;
	outputTokens: number;
}): number {
	return (
		(input.inputTokens / 1_000_000) * PROMPT_GEN_INPUT_USD_PER_1M +
		(input.outputTokens / 1_000_000) * PROMPT_GEN_OUTPUT_USD_PER_1M
	);
}
