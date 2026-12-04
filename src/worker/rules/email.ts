/** Domains of public mailbox providers (personal inboxes, not companies). */
export const PUBLIC_EMAIL_PROVIDERS: readonly string[] = [
	"gmail.com",
	"googlemail.com",
	"yahoo.com",
	"ymail.com",
	"hotmail.com",
	"outlook.com",
	"live.com",
	"msn.com",
	"icloud.com",
	"me.com",
	"aol.com",
	"protonmail.com",
	"proton.me",
];

/** Trim + lowercase. For comparison only; the stored value is left untouched. */
export function normalizeEmail(email: string): string {
	return email.trim().toLowerCase();
}

/**
 * Pragmatic validity check (not RFC-complete):
 * - non-empty local part
 * - exactly one "@"
 * - domain has at least one dot, all labels non-empty
 * - no spaces, no consecutive dots
 * Surrounding whitespace is tolerated (normalizeEmail trims it anyway).
 */
export function isValidEmailFormat(email: string): boolean {
	const trimmed = email.trim();
	if (!trimmed || /\s/.test(trimmed)) return false;

	const firstAt = trimmed.indexOf("@");
	const lastAt = trimmed.lastIndexOf("@");
	if (firstAt === -1 || firstAt !== lastAt) return false;

	const local = trimmed.slice(0, firstAt);
	const domain = trimmed.slice(firstAt + 1);
	if (!local || !domain) return false;
	if (domain.includes("..")) return false;
	if (!domain.includes(".")) return false;
	if (domain.split(".").some((label) => label.length === 0)) return false;

	return true;
}

/** Lowercase domain after the "@"; undefined if malformed. */
export function getEmailDomain(email: string): string | undefined {
	const normalized = normalizeEmail(email);
	const at = normalized.lastIndexOf("@");
	if (at === -1) return undefined;
	const domain = normalized.slice(at + 1);
	if (!domain?.includes(".") || domain.includes("..")) return undefined;
	if (domain.split(".").some((label) => label.length === 0)) return undefined;
	return domain;
}

/** Exact domain match against the public provider list. */
export function isPersonalEmail(email: string): boolean {
	const domain = getEmailDomain(email);
	if (!domain) return false;
	return PUBLIC_EMAIL_PROVIDERS.includes(domain);
}
