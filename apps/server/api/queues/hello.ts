import {handleCallback} from "@vercel/queue"
import { logger } from "../src/logger.js"

export const POST = handleCallback<string>(async (payload, metadata) => {
    logger.debug({ messageId: metadata.messageId, payload }, "queue message received")
        logger.info({ messageId: metadata.messageId }, `hello from queue ${payload}`)
})
