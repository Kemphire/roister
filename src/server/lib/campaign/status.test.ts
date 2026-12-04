import assert from "node:assert/strict";
import { test } from "node:test";
import { campaignStepsEnum } from "../../../db/schema/campaign";

// status.ts imports @db (which parses env at module load), so placeholders must
// be set before the dynamic import below.
process.env.DATABASE_URL ??= "postgresql://localhost:5432/roister-test";
process.env.JWT_SECRET ??= "test-secret";
process.env.ACCESS_TOKEN_EXPIRY ??= "3600";
process.env.REFRESH_TOKEN_EXPIRY ??= "86400";

const { isCampaignCompleted, isCampaignFailed } = await import("./status");

const stepCount = campaignStepsEnum.enumValues.length;

test("isCampaignCompleted: every expected step completed", () => {
	assert.equal(
		isCampaignCompleted({ totalSteps: stepCount, completedSteps: stepCount }),
		true,
	);
});

test("isCampaignCompleted: missing step rows are not complete", () => {
	assert.equal(
		isCampaignCompleted({
			totalSteps: stepCount - 1,
			completedSteps: stepCount - 1,
		}),
		false,
	);
});

test("isCampaignCompleted: a non-completed step blocks completion", () => {
	assert.equal(
		isCampaignCompleted({
			totalSteps: stepCount,
			completedSteps: stepCount - 1,
		}),
		false,
	);
});

test("isCampaignFailed: any failed step marks the campaign failed", () => {
	assert.equal(isCampaignFailed({ failedSteps: 0 }), false);
	assert.equal(isCampaignFailed({ failedSteps: 1 }), true);
});
