import type { NextConfig } from "next";

const nextConfig: NextConfig = {
	serverExternalPackages: [
		"pg",
		"pino",
		"unpdf",
		"csv-parse",
		"argon2",
		"nodejs-polars",
	],
};

export default nextConfig;
