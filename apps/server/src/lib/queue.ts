import { QueueClient } from "@vercel/queue";
import { logger } from "../logger.js";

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
