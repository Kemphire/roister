import { domainsMatch, extractCompanyDomain } from "@worker/rules/domain";
import { getEmailDomain, isPersonalEmail } from "@worker/rules/email";

export type PostFitVerdict = "personal_email" | "domain_mismatch" | "ok";

export type PostFitEvaluation =
	| { verdict: Exclude<PostFitVerdict, "ok">; reason: string }
	| { verdict: "ok" };

/**
 * The two email rules pruned here, after both fit checks have run.
 * Short-circuit order: personal -> domain_mismatch -> ok.
 *
 * Malformed emails are not re-checked: preprocessing guarantees every lead
 * that reached this step has a valid email format (its `malformed` verdict
 * short-circuits first).
 *
 * Exception: when the company domain equals the email domain, a public
 * provider (e.g. gmail.com as the company's own mailbox) is kept rather
 * than dropped.
 */
export function evaluatePostFitLead(input: {
	email: string;
	/** From metadata.extra["company_website"]; empty string treated as absent. */
	companyWebsite?: string;
}): PostFitEvaluation {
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
