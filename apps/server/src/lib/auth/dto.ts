import * as v from "valibot";

export const signupReqSchema = v.object({
	name: v.string(),
	email: v.pipe(v.string(), v.email()),
	password: v.pipe(v.string(), v.nonEmpty()),
});

export const loginReqSchema = v.object({
	email: v.pipe(v.string(), v.email()),
	password: v.pipe(v.string(), v.nonEmpty()),
});

export const refreshReqSchema = v.object({
	"refresh-token": v.pipe(v.string(), v.nonEmpty()),
});


export type SignupInput = v.InferInput<typeof signupReqSchema>;
export type LoginInput = v.InferInput<typeof loginReqSchema>;
export type RefreshInput = v.InferInput<typeof refreshReqSchema>;
