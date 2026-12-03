import { handleHello } from "../src/hello.js";

const message = process.argv.slice(2).find((arg) => arg !== "--");

if (!message) {
	console.error('usage: pnpm job -- "your message"');
	process.exit(1);
}

handleHello(message);
