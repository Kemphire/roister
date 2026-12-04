/**
 * Symbols removed from names: emoji (Extended_Pictographic / Emoji_Presentation)
 * plus the general Symbol category (flags, coins, etc.).
 */
const SYMBOL_RE = /[\p{Extended_Pictographic}\p{Emoji_Presentation}\p{S}]+/gu;

/** Leading honorific ("Dr", "Prof", ...) with optional period. */
const TITLE_PREFIX_RE = /^(dr|prof|professor|mr|mrs|ms|miss|sir)\.?\s+/i;

/**
 * Remove emoji/symbols, then strip at most one leading title. If anything was
 * removed and more than one word remains, keep only the first word (the title
 * likely took the surname's spot); otherwise keep the whole trimmed name.
 */
export function cleanPersonName(name: string): string {
	const symbolsRemoved = name.replace(SYMBOL_RE, " ") !== name;
	const collapsed = name.replace(SYMBOL_RE, " ").replace(/\s+/g, " ").trim();
	const prefixMatch = collapsed.match(TITLE_PREFIX_RE);
	const stripped = collapsed.replace(TITLE_PREFIX_RE, "").trim();

	const removed = symbolsRemoved || prefixMatch !== null;
	if (removed && stripped.split(" ").length > 1) {
		// biome-ignore lint/style/noNonNullAssertion: split of a non-empty string always yields a first element
		return stripped.split(" ")[0]!;
	}
	return stripped;
}

/** Company suffixes, tried longest first; multi-word suffixes allow ", " / "." separators. */
const COMPANY_SUFFIXES = [
	"incorporated",
	"corporation",
	"pte ltd",
	"pty ltd",
	"co ltd",
	"limited",
	"company",
	"pllc",
	"gmbh",
	"corp",
	"llc",
	"llp",
	"inc",
	"ltd",
	"plc",
	"sarl",
	"co",
	"ag",
	"sa",
	"bv",
];

const SUFFIX_PATTERNS = [...COMPANY_SUFFIXES]
	.sort((a, b) => b.length - a.length)
	.map(
		(suffix) =>
			new RegExp(
				`[\\s.,]*\\b(?:${suffix.split(" ").join("[\\s.,]+")})[\\s.,]*$`,
				"i",
			),
	);

/** `<headline> (<expansion>)` with the parenthesis at the end. */
const PAREN_TAIL_RE = /^(.+?)\s*\(([^)]+)\)\s*$/;

const HEADLINE_SEPARATORS = [" - ", " – ", " — ", " | "];

/** Repeatedly remove trailing suffix tokens (longest first), trimming separators. */
function stripTrailingSuffixes(value: string): string {
	let current = value.trim();
	for (;;) {
		const next = SUFFIX_PATTERNS.reduce<string>(
			(acc, pattern) =>
				acc
					.replace(pattern, "")
					.replace(/[\s.,]+$/, "")
					.trim(),
			current,
		);
		if (next === current || next === "") return current;
		current = next;
	}
}

/**
 * Drop abbreviation headlines, trailing taglines, and legal suffixes:
 * 1. "TFWW, Inc (TForce Worldwide)" -> the parenthesized expansion.
 * 2. "Foo - Powered by AI" -> cut the headline after the first separator.
 * 3. "Acme, Inc." -> strip trailing company suffix tokens.
 * Never returns an empty string (falls back to the trimmed input).
 */
export function cleanCompanyName(name: string): string {
	const trimmed = name.trim();

	const parenTail = trimmed.match(PAREN_TAIL_RE);
	if (parenTail) {
		const headline = parenTail[1]?.trim() ?? "";
		const expansion = parenTail[2]?.trim() ?? "";
		if (headline.length > 0 && expansion.length > 0) return expansion;
	}

	const separatorIndex = HEADLINE_SEPARATORS.reduce<number | null>(
		(earliest, separator) => {
			const index = trimmed.indexOf(separator);
			if (index === -1) return earliest;
			return earliest === null || index < earliest ? index : earliest;
		},
		null,
	);
	let headline = trimmed;
	if (separatorIndex !== null) {
		const cut = trimmed.slice(0, separatorIndex).trim();
		if (cut.length > 0) headline = cut;
	}

	const stripped = stripTrailingSuffixes(headline);
	return stripped.length > 0 ? stripped : trimmed;
}
