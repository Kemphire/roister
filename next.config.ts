import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	serverExternalPackages: [
		"@neondatabase/serverless",
		"pino",
		"unpdf",
		"csv-parse",
		"argon2",
		"nodejs-polars",
	],
};

export default nextConfig;
