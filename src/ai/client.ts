import { createGoogleGenerativeAI, type GoogleProvider } from "@ai-sdk/google";

export const PROMPT_GEN_MODEL_ID = "gemini-3.5-flash-lite";

// Decision model for company_fit / title_fit lead checks.
// Free-tier limits: 200 RPM / 50k TPM / 10k RPD.
export const FIT_CHECK_MODEL_ID = "gemini-decision-1";

let googleProvider: GoogleProvider | undefined;

function requireGeminiApiKey(): string {
	const apiKey = process.env.GEMINI_API_KEY;
	if (!apiKey) throw new Error("GEMINI_API_KEY is not set");
	return apiKey;
}

function getGoogleProvider(): GoogleProvider {
	googleProvider ??= createGoogleGenerativeAI({
		apiKey: requireGeminiApiKey(),
	});
	return googleProvider;
}

export function promptGenModel() {
	return getGoogleProvider()(PROMPT_GEN_MODEL_ID);
}

export function fitCheckModel() {
	return getGoogleProvider().decisionModel(FIT_CHECK_MODEL_ID);
}
