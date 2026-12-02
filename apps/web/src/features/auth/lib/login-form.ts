import { login } from "./auth";
import type { LoginFormValues } from "./schemas";
import { invalidateSession } from "./session";

type FormCallbacks = {
	onSuccess: () => void;
	onError: (message: string) => void;
};

export function getLoginFormOptions({ onSuccess, onError }: FormCallbacks) {
	return {
		defaultValues: { email: "", password: "" } as LoginFormValues,
		onSubmit: async ({ value }: { value: LoginFormValues }) => {
			try {
				await login(value);
				invalidateSession();
				onSuccess();
			} catch (err) {
				onError(err instanceof Error ? err.message : "Login failed");
			}
		},
	};
}
