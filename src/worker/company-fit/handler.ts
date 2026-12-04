import { leadsTable } from "@db/schema/leads";
import type { CompanyFitJob } from "@server/lib/queue/types";
import { eq } from "drizzle-orm";
import { handleFitBatch } from "../fit/batch";

export async function handleCompanyFit(job: CompanyFitJob): Promise<void> {
	return handleFitBatch(job, {
		stepKey: "company_fit",
		fitColumn: "companyFit",
		// Every lead preprocessing did not prune.
		eligibility: eq(leadsTable.status, "pending"),
	});
}
