import { createCampaign } from "./campaigns";

export type CreateCampaignFormValues = {
	name: string;
	leadsFile: File | null;
	icpFile: File | null;
};

type FormCallbacks = {
	onSuccess: () => void;
	onError: (message: string) => void;
};

export function getCreateCampaignFormOptions({
	onSuccess,
	onError,
}: FormCallbacks) {
	return {
		defaultValues: {
			name: "",
			leadsFile: null,
			icpFile: null,
		} as CreateCampaignFormValues,
		onSubmit: async ({ value }: { value: CreateCampaignFormValues }) => {
			try {
				await createCampaign(
					value as { name: string; leadsFile: File; icpFile: File },
				);
				onSuccess();
			} catch (err) {
				onError(err instanceof Error ? err.message : "Create campaign failed");
			}
		},
	};
}
