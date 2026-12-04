import { isValidEmailFormat, normalizeEmail } from "@worker/rules/email";

export type PreprocessVerdict = "malformed" | "duplicate" | "ok";

export type PreprocessEvaluation =
	| { verdict: Exclude<PreprocessVerdict, "ok">; reason: string }
	| { verdict: "ok" };

/**
 * Short-circuit order: malformed -> duplicate -> ok.
 *
 * The personal-email and domain-match rules moved to the post_fit_check step,
 * which runs after both fit checks have completed.
 */
export function evaluateLead(
	input: { email: string },
	seenEmails: Iterable<string> = [],
): PreprocessEvaluation {
	if (!isValidEmailFormat(input.email)) {
		return { verdict: "malformed", reason: "invalid email format" };
	}

	const normalized = normalizeEmail(input.email);
	if ([...seenEmails].some((seen) => normalizeEmail(seen) === normalized)) {
		return { verdict: "duplicate", reason: "duplicate email address" };
	}

	return { verdict: "ok" };
}
