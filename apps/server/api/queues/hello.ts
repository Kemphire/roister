import {handleCallback} from "@vercel/queue"

export const POST = handleCallback<string>(async (payload, metadata) => {
    console.log(`hello from queue ${payload}`, metadata.messageId)
})