export function handleHello(message: string, messageId?: string) {
	console.log(`[hello] received "${message}"`, messageId ? { messageId } : {});
}
