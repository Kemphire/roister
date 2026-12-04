"use client";

import type { Campaign } from "@db/schema/campaign";
import { createContext, type ReactNode, useContext } from "react";

type CampaignContextValue = {
	/** Header campaign row; null while loading or on failure (see error). */
	campaign: Campaign | null;
	/** Set when the campaign row could not be loaded. */
	error: string | null;
	reload: () => void;
};

const CampaignContext = createContext<CampaignContextValue | null>(null);

export function CampaignProvider({
	value,
	children,
}: {
	value: CampaignContextValue;
	children: ReactNode;
}) {
	return (
		<CampaignContext.Provider value={value}>
			{children}
		</CampaignContext.Provider>
	);
}

export function useCampaignContext(): CampaignContextValue {
	const ctx = useContext(CampaignContext);
	if (!ctx) {
		throw new Error(
			"useCampaignContext must be used within a CampaignProvider",
		);
	}
	return ctx;
}
