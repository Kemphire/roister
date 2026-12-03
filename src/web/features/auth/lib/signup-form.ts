import { signup } from "./auth";
import type { SignupFormValues } from "./schemas";
import { invalidateSession } from "./session";

type FormCallbacks = {
	onSuccess: () => void;
	onError: (message: string) => void;
};

export function getSignupFormOptions({ onSuccess, onError }: FormCallbacks) {
	return {
		defaultValues: { name: "", email: "", password: "" } as SignupFormValues,
		onSubmit: async ({ value }: { value: SignupFormValues }) => {
			try {
				await signup(value);
				invalidateSession();
				onSuccess();
			} catch (err) {
				onError(err instanceof Error ? err.message : "Signup failed");
			}
		},
	};
}
