import { sValidator } from "@hono/standard-validator";
import { Hono } from "hono";
import { requireAuth } from "../auth/middleware.js";
import {
	campaignCreateSchema,
	campaignUpdateSchema,
	getCampaignsParams,
} from "./dto.js";
import {
	createCampaign,
	deleteCampaign,
	getCampaignById,
	getCampaigns,
	patchCampaign,
} from "./service.js";

const app = new Hono()
	.use(requireAuth)
	.get("/", sValidator("query", getCampaignsParams), async (c) => {
		const user = c.get("user");
		const query = c.req.valid("query");

		const response = await getCampaigns(user.id, query.page, query.limit);
		return c.json(response, 200);
	})

	.get("/:id", async (c) => {
		const user = c.get("user");
		const id = c.req.param("id");

		const campaign = await getCampaignById(user.id, id);
		return c.json(campaign, 200);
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
			icpFile: form.icpFile,
			leadsFile: form.leadsFile
		});

		return c.json(campaign, 201);
	});

export default app;
