import * as v from "valibot";

export const getCampaignsParams = v.object({
	limit: v.pipe(
		v.optional(v.string(), "10"),
		v.transform(Number),
		v.number(),
		v.integer(),
		v.minValue(1),
	),
	page: v.pipe(
		v.optional(v.string(), "1"),
		v.transform(Number),
		v.number(),
		v.integer(),
		v.minValue(1),
	),
});

export const campaignCreateSchema = v.object({
	name: v.pipe(v.string(), v.nonEmpty()),
	leadsFile: v.pipe(
		v.file(),
		v.maxSize(
			2 * 1024 * 1024 * 1024,
			"Please select a file smaller than 2 GB.",
		),
		v.mimeType(["text/csv"]),
	),
	icpFile: v.pipe(
		v.file(),
		v.maxSize(1 * 1024 * 1024 * 1024),
		v.mimeType(["application/pdf"]),
	),
});

export const campaignUpdateSchema = v.object({
	newStatus: v.picklist(["paused", "pending"]),
});

// Fit filters are tri-state: "unevaluated" matches leads the fit step hasn't
// reached yet (fit column is null).
export const fitFilterSchema = v.picklist([
	"all",
	"fit",
	"no_fit",
	"unevaluated",
]);

export const statusFilterSchema = v.picklist(["all", "pending", "pruned"]);

export const getCampaignLeadsParams = v.object({
	limit: v.pipe(
		v.optional(v.string(), "50"),
		v.transform(Number),
		v.number(),
		v.integer(),
		v.minValue(1),
		v.maxValue(200),
	),
	page: v.pipe(
		v.optional(v.string(), "1"),
		v.transform(Number),
		v.number(),
		v.integer(),
		v.minValue(1),
	),
	companyFit: v.optional(fitFilterSchema, "all"),
	titleFit: v.optional(fitFilterSchema, "all"),
	// Defaults to pending-only (non-pruned); "pruned"/"all" opt into pruned leads.
	status: v.optional(statusFilterSchema, "pending"),
});

// CSV export takes the same tri-state filters as the leads list, without paging.
export const exportLeadsParams = v.omit(getCampaignLeadsParams, [
	"page",
	"limit",
]);
