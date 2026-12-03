import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	serverExternalPackages: [
		"@neondatabase/serverless",
		"pino",
		"unpdf",
		"csv-parse",
		"argon2",
	],
};

export default nextConfig;
