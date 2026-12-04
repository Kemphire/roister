/**
 * Heuristic: strip protocol, leading "www.", and take only the host part
 * (cut at the first "/", "?", "#", or ":port").
 */
export function extractCompanyDomain(website: string): string | undefined {
	const host = website
		.trim()
		.toLowerCase()
		.replace(/^https?:\/\//, "")
		.replace(/^www\./, "")
		.split(/[/?#:]/)[0];

	if (!host?.includes(".")) return undefined;
	return host;
}

/**
 * Labels that, combined with a short final label, look like a multi-part
 * public suffix ("co.uk", "com.au", ...). Pragmatic, not a full PSL.
 */
const MULTI_PART_TLD_FIRST_LABELS = new Set([
	"co",
	"com",
	"org",
	"net",
	"gov",
	"edu",
	"ac",
]);

/**
 * Heuristic root of a domain, ignoring the TLD tail:
 * - 1 label: the label itself
 * - 2 labels ("acme.com"): the first label
 * - 3+ labels: the second-to-last label, unless it looks like part of a
 *   multi-part public suffix ("co.uk") — then one label further left.
 * This keeps "sub.acme.com" ≈ "acme.io" and "acme.co.uk" ≈ "acme.com".
 */
function rootLabel(domain: string): string {
	const labels = domain.split(".");
	if (labels.length === 1) return labels[0];
	if (labels.length === 2) return labels[0];

	const secondToLast = labels[labels.length - 2];
	const last = labels[labels.length - 1];
	if (
		secondToLast !== undefined &&
		last !== undefined &&
		MULTI_PART_TLD_FIRST_LABELS.has(secondToLast) &&
		last.length === 2
	) {
		// biome-ignore lint/style/noNonNullAssertion: labels.length >= 3 guarantees index labels.length - 3 exists
		return labels[labels.length - 3]!;
	}
	// biome-ignore lint/style/noNonNullAssertion: labels.length >= 3 guarantees index labels.length - 2 exists
	return secondToLast!;
}

/** Exact match wins; otherwise compare heuristic root labels, case-insensitively. */
export function domainsMatch(
	companyDomain: string,
	emailDomain: string,
): boolean {
	const company = companyDomain.trim().toLowerCase();
	const email = emailDomain.trim().toLowerCase();
	if (!company || !email) return false;
	if (company === email) return true;
	return rootLabel(company) === rootLabel(email);
}
