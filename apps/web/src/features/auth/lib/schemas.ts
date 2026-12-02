import * as v from "valibot";

export const nameSchema = v.pipe(
	v.string(),
	v.trim(),
	v.nonEmpty("Name is required"),
	v.minLength(2, "At least 2 characters"),
);

export const emailSchema = v.pipe(
	v.string(),
	v.trim(),
	v.nonEmpty("Email is required"),
	v.email("Enter a valid email"),
);

export const passwordSchema = v.pipe(
	v.string(),
	v.nonEmpty("Password is required"),
	v.minLength(8, "At least 8 characters"),
);

export const loginSchema = v.object({
	email: emailSchema,
	password: passwordSchema,
});

export const signupSchema = v.object({
	name: nameSchema,
	email: emailSchema,
	password: passwordSchema,
});

export type LoginFormValues = v.InferInput<typeof loginSchema>;
export type SignupFormValues = v.InferInput<typeof signupSchema>;
