/**
 * Vercel sends `Authorization: Bearer <CRON_SECRET>` for Cron Jobs and path
 * schedules. Fail closed when the secret is not configured.
 */
export function verifyCronRequest(request: Request): boolean {
	const secret = process.env.CRON_SECRET;
	if (!secret) return false;
	return request.headers.get("authorization") === `Bearer ${secret}`;
}
