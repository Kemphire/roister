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
