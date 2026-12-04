import { QueueClient } from "@vercel/queue";
import { logger } from "../../logger";
import {
	COMPANY_FIT_TOPIC,
	type CompanyFitJob,
	ICP_DOC_TOPIC,
	type IcpDocJob,
	LEADS_CSV_TOPIC,
	type LeadsCsvJob,
	POST_FIT_CHECK_TOPIC,
	type PostFitCheckJob,
	PREPROCESS_TOPIC,
	PROMPT_GEN_TOPIC,
	type PreprocessJob,
	type PromptGenJob,
	TITLE_FIT_TOPIC,
	type TitleFitJob,
} from "./types";

export const queue = new QueueClient({
	// Outside Vercel there is no deployment to pin to, so local sends don't throw.
	deploymentId: process.env.VERCEL_DEPLOYMENT_ID ? undefined : null,
});

export async function publishIcpDocProcessing(job: IcpDocJob) {
	const { messageId } = await queue.send(ICP_DOC_TOPIC, job, {
		idempotencyKey: `icp-doc:${job.icpDocId}`,
	});
	logger.info({ messageId, icpDocId: job.icpDocId }, "published icp doc job");
	return messageId;
}

export async function publishLeadsCsvProcessing(job: LeadsCsvJob) {
	const { messageId } = await queue.send(LEADS_CSV_TOPIC, job, {
		idempotencyKey: `leads-doc:${job.leadDocId}`,
	});
	logger.info(
		{ messageId, leadDocId: job.leadDocId },
		"published leads csv job",
	);
	return messageId;
}

export async function publishPromptGen(job: PromptGenJob) {
	const { messageId } = await queue.send(PROMPT_GEN_TOPIC, job, {
		idempotencyKey: `prompt-gen:${job.campaignId}`,
	});
	logger.info(
		{ messageId, campaignId: job.campaignId },
		"published prompt gen job",
	);
	return messageId;
}

export async function publishPreprocessing(job: PreprocessJob) {
	const { messageId } = await queue.send(PREPROCESS_TOPIC, job, {
		idempotencyKey: `preprocess:${job.campaignId}:${job.fromRow}`,
	});
	logger.info(
		{
			messageId,
			campaignId: job.campaignId,
			fromRow: job.fromRow,
			toRow: job.toRow,
		},
		"published preprocessing job",
	);
	return messageId;
}

export async function publishCompanyFit(job: CompanyFitJob) {
	const { messageId } = await queue.send(COMPANY_FIT_TOPIC, job, {
		idempotencyKey: `company-fit:${job.campaignId}:${job.fromRow}`,
	});
	logger.info(
		{
			messageId,
			campaignId: job.campaignId,
			fromRow: job.fromRow,
			toRow: job.toRow,
		},
		"published company fit job",
	);
	return messageId;
}

export async function publishTitleFit(job: TitleFitJob) {
	const { messageId } = await queue.send(TITLE_FIT_TOPIC, job, {
		idempotencyKey: `title-fit:${job.campaignId}:${job.fromRow}`,
	});
	logger.info(
		{
			messageId,
			campaignId: job.campaignId,
			fromRow: job.fromRow,
			toRow: job.toRow,
		},
		"published title fit job",
	);
	return messageId;
}

export async function publishPostFitCheck(job: PostFitCheckJob) {
	const { messageId } = await queue.send(POST_FIT_CHECK_TOPIC, job, {
		idempotencyKey: `post-fit:${job.campaignId}:${job.fromRow}`,
	});
	logger.info(
		{
			messageId,
			campaignId: job.campaignId,
			fromRow: job.fromRow,
			toRow: job.toRow,
		},
		"published post fit check job",
	);
	return messageId;
}
