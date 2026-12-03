export function retry(deliveryCount: number) {
	if (deliveryCount >= 3) return { acknowledge: true as const };
	return { afterSeconds: Math.min(300, 2 ** deliveryCount * 5) };
}
