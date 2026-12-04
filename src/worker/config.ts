const DEFAULT_LEAD_BATCH_SIZE = 120;

/** Number of leads per preprocessing batch/message (env-configurable). */
export function getLeadBatchSize(): number {
	const raw = process.env.LEAD_BATCH_SIZE;
	if (!raw) return DEFAULT_LEAD_BATCH_SIZE;
	const parsed = Number.parseInt(raw, 10);
	if (!Number.isInteger(parsed) || parsed <= 0) return DEFAULT_LEAD_BATCH_SIZE;
	return parsed;
}
