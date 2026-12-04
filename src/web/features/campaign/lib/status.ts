import type { Campaign } from "@db/schema/campaign";

export type StatusTone =
	| "neutral"
	| "primary"
	| "success"
	| "info"
	| "warning"
	| "danger";

export const campaignStatusTones: Record<Campaign["status"], StatusTone> = {
	completed: "success",
	processing: "info",
	pending: "warning",
	paused: "neutral",
	failed: "danger",
};
