import { leadsTable } from "@db/schema/leads";
import type { TitleFitJob } from "@server/lib/queue/types";
import { eq } from "drizzle-orm";
import { handleFitBatch } from "../fit/batch";

export async function handleTitleFit(job: TitleFitJob): Promise<void> {
	return handleFitBatch(job, {
		stepKey: "title_fit",
		fitColumn: "titleFit",
		// Only leads that passed company_fit.
		eligibility: eq(leadsTable.companyFit, true),
	});
}
