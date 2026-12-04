import { normalizeEmail } from "@worker/rules/email";

export type DuplicateLikeLead = { rowNum: number; email: string };

/**
 * Emails (normalized) that should be pruned: every occurrence after the first,
 * counting alreadySeenEmails as coming before all leads. Input must be
 * rowNum-ordered; sorted defensively here. Uses a per-call "seen" copy so the
 * caller's set is never mutated. Returns each duplicate email once.
 */
export function findDuplicateEmails(
	leads: DuplicateLikeLead[],
	alreadySeenEmails: Iterable<string> = [],
): string[] {
	const seen = new Set([...alreadySeenEmails].map(normalizeEmail));
	const duplicates = new Set<string>();

	const sorted = [...leads].sort((a, b) => a.rowNum - b.rowNum);
	for (const lead of sorted) {
		const email = normalizeEmail(lead.email);
		if (seen.has(email)) {
			duplicates.add(email);
		}
		seen.add(email);
	}

	return [...duplicates];
}

/** Normalized emails of all given leads (seeds the next batch from earlier rows). */
export function buildSeenEmailSet(leads: DuplicateLikeLead[]): Set<string> {
	return new Set(leads.map((lead) => normalizeEmail(lead.email)));
}
