import { domainsMatch, extractCompanyDomain } from "./domain";
import {
	getEmailDomain,
	isPersonalEmail,
	isValidEmailFormat,
	normalizeEmail,
} from "./email";

export type PreprocessVerdict =
	| "malformed"
	| "duplicate"
	| "personal_email"
	| "domain_mismatch"
	| "ok";

/** Values come from the imported lead row; extra columns are raw CSV strings. */
export type PreprocessExtra = Record<string, string> | undefined;

export type PreprocessInput = {
	email: string;
	/** From metadata.extra["company_website"]; empty string treated as absent. */
	companyWebsite?: string;
	/** Raw CSV extra columns (kept for future rules; unused today). */
	extra?: PreprocessExtra;
};

export type PreprocessEvaluation =
	| { verdict: Exclude<PreprocessVerdict, "ok">; reason: string }
	| { verdict: "ok" };

/**
 * Short-circuit order: malformed -> duplicate -> personal -> domain_mismatch -> ok.
 * Exception: when the company domain equals the email domain, a public provider
 * (e.g. gmail.com as the company's own mailbox) is kept rather than dropped.
 */
export function evaluateLead(
	input: PreprocessInput,
	seenEmails: Iterable<string> = [],
): PreprocessEvaluation {
	if (!isValidEmailFormat(input.email)) {
		return { verdict: "malformed", reason: "invalid email format" };
	}

	const normalized = normalizeEmail(input.email);
	if ([...seenEmails].some((seen) => normalizeEmail(seen) === normalized)) {
		return { verdict: "duplicate", reason: "duplicate email address" };
	}

	const emailDomain = getEmailDomain(input.email);
	const companyDomain = input.companyWebsite
		? extractCompanyDomain(input.companyWebsite)
		: undefined;
	const sameDomain =
		emailDomain !== undefined &&
		companyDomain !== undefined &&
		companyDomain === emailDomain;

	if (!sameDomain && isPersonalEmail(input.email)) {
		return { verdict: "personal_email", reason: "public mailbox provider" };
	}

	if (
		companyDomain !== undefined &&
		emailDomain !== undefined &&
		!domainsMatch(companyDomain, emailDomain)
	) {
		return {
			verdict: "domain_mismatch",
			reason: `email domain "${emailDomain}" does not match company domain "${companyDomain}"`,
		};
	}

	return { verdict: "ok" };
}
