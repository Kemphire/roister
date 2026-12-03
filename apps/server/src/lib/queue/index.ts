import { QueueClient } from "@vercel/queue";
import { logger } from "../../logger.js";
import {
	ICP_DOC_TOPIC,
	type IcpDocJob,
	LEADS_CSV_TOPIC,
	type LeadsCsvJob,
} from "./types.js";

export const queue = new QueueClient({
	// Outside Vercel there is no deployment to pin to, so local sends don't throw.
	deploymentId: process.env.VERCEL_DEPLOYMENT_ID ? undefined : null,
});

export async function publishHello(message: string) {
	try {
		const { messageId } = await queue.send("hello", message);
		logger.info({ messageId }, "published hello message");
		return messageId;
	} catch (error) {
		logger.error({ err: error }, "failed to publish hello message");
		return null;
	}
}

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
