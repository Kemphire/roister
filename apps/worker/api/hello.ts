import { handleCallback } from "@vercel/queue";
import { handleHello } from "../src/hello.js";

export const POST = handleCallback<string>((message, metadata) => {
	handleHello(message, metadata.messageId);
});
