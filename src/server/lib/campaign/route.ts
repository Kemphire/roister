import { sValidator } from "@hono/standard-validator";
import { Hono } from "hono";
import { requireAuth } from "../auth/middleware";
import {
	publishIcpDocProcessing,
	publishLeadsCsvProcessing,
} from "../queue/index";
import {
	campaignCreateSchema,
	campaignUpdateSchema,
	exportLeadsParams,
	getCampaignLeadsParams,
	getCampaignsParams,
} from "./dto";
import {
	createCampaign,
	deleteCampaign,
	exportCampaignLeads,
	getCampaignDetail,
	getCampaignFiles,
	getCampaignLeads,
	getCampaignOverview,
	getCampaignPrompts,
	getCampaigns,
	patchCampaign,
	uploadCampaignFiles,
} from "./service";

const app = new Hono()
	.use(requireAuth)
	.get("/", sValidator("query", getCampaignsParams), async (c) => {
		const user = c.get("user");
		const query = c.req.valid("query");

		const response = await getCampaigns(user.id, query.page, query.limit);
		return c.json(response, 200);
	})

	.get("/:id/prompt", async (c) => {
		const user = c.get("user");
		const id = c.req.param("id");

		const response = await getCampaignPrompts(user.id, id);
		return c.json(response, 200);
	})

	.get("/:id/files", async (c) => {
		const user = c.get("user");
		const id = c.req.param("id");

		const response = await getCampaignFiles(user.id, id);
		return c.json(response, 200);
	})

	.get("/:id/leads", sValidator("query", getCampaignLeadsParams), async (c) => {
		const user = c.get("user");
		const id = c.req.param("id");
		const query = c.req.valid("query");

		const response = await getCampaignLeads(
			user.id,
			id,
			{
				companyFit: query.companyFit,
				titleFit: query.titleFit,
				status: query.status,
			},
			query.page,
			query.limit,
		);
		return c.json(response, 200);
	})

	.get(
		"/:id/leads/export",
		sValidator("query", exportLeadsParams),
		async (c) => {
			const user = c.get("user");
			const id = c.req.param("id");
			const query = c.req.valid("query");

			const { csv, fileName } = await exportCampaignLeads(user.id, id, {
				companyFit: query.companyFit,
				titleFit: query.titleFit,
				status: query.status,
			});
			return c.body(csv, 200, {
				"Content-Type": "text/csv; charset=utf-8",
				"Content-Disposition": `attachment; filename="${fileName}"`,
			});
		},
	)

	.get("/:id/overview", async (c) => {
		const user = c.get("user");
		const id = c.req.param("id");

		const response = await getCampaignOverview(user.id, id);
		return c.json(response, 200);
	})

	.get("/:id", async (c) => {
		const user = c.get("user");
		const id = c.req.param("id");

		const response = await getCampaignDetail(user.id, id);
		return c.json(response, 200);
	})

	.patch("/:id", sValidator("json", campaignUpdateSchema), async (c) => {
		const user = c.get("user");
		const id = c.req.param("id");
		const newStatus = c.req.valid("json").newStatus;

		const campaign = await patchCampaign(user.id, id, newStatus);
		return c.json(campaign, 200);
	})

	.delete("/:id", async (c) => {
		const user = c.get("user");
		const id = c.req.param("id");

		const campaign = await deleteCampaign(user.id, id);
		return c.json(campaign);
	})

	.post("/", sValidator("form", campaignCreateSchema), async (c) => {
		const user = c.get("user");
		const form = c.req.valid("form");

		const campaign = await createCampaign({
			name: form.name,
			userId: user.id,
			status: "pending",
			metadata: null,
		});

		const { leadDoc, icpDoc } = await uploadCampaignFiles(campaign.id, {
			leadsFile: form.leadsFile,
			icpFile: form.icpFile,
		});

		const leadsJob = {
			leadDocId: leadDoc.id,
			campaignId: campaign.id,
			// biome-ignore lint/style/noNonNullAssertion: upload succeeded, value is guaranteed
			fileKey: leadDoc.fileKey!,
			// biome-ignore lint/style/noNonNullAssertion: upload succeeded, value is guaranteed
			fileUrl: leadDoc.metadata!.fileUrl!,
		};

		const icpJob = {
			icpDocId: icpDoc.id,
			campaignId: campaign.id,
			// biome-ignore lint/style/noNonNullAssertion: upload succeeded, value is guaranteed
			pdfKey: icpDoc.pdfKey!,
			// biome-ignore lint/style/noNonNullAssertion: upload succeeded, value is guaranteed
			pdfUrl: icpDoc.metadata!.pdfUrl!,
		};

		await publishLeadsCsvProcessing(leadsJob);
		await publishIcpDocProcessing(icpJob);

		return c.json(campaign, 201);
	});

export default app;
