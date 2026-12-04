import {
	acquireFitCheckCapacity,
	type FitCheckRateLimits,
} from "@worker/rate-limit";
import { experimental_decide as decide } from "ai";
import { FIT_CHECK_MODEL_ID, fitCheckModel } from "./client";
import { estimateFitCheckCostUsd } from "./pricing";

export type FitCheckVerdict = "fit" | "no_fit";

// Lead fields sent as the shared decision state. All leads of a batch go into
// one request; each lead is evaluated by its own choice question.
export type FitCheckLead = {
	rowNum: number;
	fullName: string;
	title: string;
	organization: string | null;
	extra?: Record<string, string>;
};

export type FitCheckUsage = {
	model: string;
	inputTokens: number;
	outputTokens: number;
	totalTokens: number;
	costUsd: number;
	durationMs: number;
};

export type FitCheckResult = {
	verdicts: Map<number, FitCheckVerdict>;
	usage: FitCheckUsage;
};

const CRITERIA = {
	fit: "the lead matches the criteria",
	no_fit: "the lead does not match the criteria",
} as const;

// Fixed suffix of each per-lead question, before the rowNum digits. Kept in
// sync with the template inside runFitCheck so estimates match the wire format.
const QUESTION_BOILERPLATE_PREFIX = "\n\nEvaluate the lead with rowNum ";
const QUESTION_BOILERPLATE_SUFFIX =
	' from the state. Answer "fit" if the lead matches the criteria, or "no_fit" if it does not.';

// Shared per-request overhead not attributable to a single lead: criteria
// strings, question keys, and the JSON envelope.
const FIXED_OVERHEAD_TOKENS = 256;

// Rough pre-call token estimate (~4 chars/token heuristic with margin). The
// prompt is repeated once per lead in the question instructions, so it is
// counted for every lead.
export function estimateFitCheckTokens(input: {
	prompt: string;
	leads: FitCheckLead[];
}): number {
	const { prompt, leads } = input;

	let perLeadTokens = 0;
	for (const lead of leads) {
		const stateChars = JSON.stringify({
			rowNum: lead.rowNum,
			fullName: lead.fullName,
			title: lead.title,
			organization: lead.organization,
			extra: lead.extra ?? {},
		}).length;
		const questionChars =
			prompt.length +
			QUESTION_BOILERPLATE_PREFIX.length +
			String(lead.rowNum).length +
			QUESTION_BOILERPLATE_SUFFIX.length;
		const chars = stateChars + questionChars;
		perLeadTokens += Math.ceil((chars / 4) * 1.1);
	}

	return FIXED_OVERHEAD_TOKENS + perLeadTokens;
}

// Runs a fit check while respecting the decision model's TPM/RPM limits.
// Batches whose estimated token count exceeds the TPM limit are split into
// smaller sub-batches; each sub-batch acquires bucket capacity (Postgres
// token bucket, see src/worker/rate-limit.ts) before its decide() call.
export async function runFitCheckWithRateLimit(input: {
	prompt: string;
	leads: FitCheckLead[];
	limits: FitCheckRateLimits;
}): Promise<FitCheckResult> {
	const { prompt, leads, limits } = input;

	if (leads.length === 0) {
		return runFitCheck({ prompt, leads });
	}

	// Per-lead token estimates excluding the shared fixed overhead.
	const perLeadEstimates = leads.map(
		(lead) =>
			estimateFitCheckTokens({ prompt, leads: [lead] }) - FIXED_OVERHEAD_TOKENS,
	);

	// Greedy split by tokens, capped at 1,000 leads per request (the Google
	// Decisions question limit; with LEAD_BATCH_SIZE <= 120 just a safety net).
	const subBatches: FitCheckLead[][] = [];
	const subBatchEstimates: number[] = [];
	let current: FitCheckLead[] = [];
	let currentTokens = 0;

	const flush = () => {
		if (current.length === 0) return;
		subBatches.push(current);
		subBatchEstimates.push(FIXED_OVERHEAD_TOKENS + currentTokens);
		current = [];
		currentTokens = 0;
	};

	for (let i = 0; i < leads.length; i++) {
		const estimate = perLeadEstimates[i];
		if (
			current.length > 0 &&
			(current.length >= 1000 ||
				FIXED_OVERHEAD_TOKENS + currentTokens + estimate > limits.tpmLimit)
		) {
			flush();
		}
		if (
			current.length === 0 &&
			estimate + FIXED_OVERHEAD_TOKENS > limits.tpmLimit
		) {
			// A single lead cannot be split further; it becomes its own sub-batch.
			// acquireFitCheckCapacity caps the acquire estimate at the TPM limit,
			// so oversized singletons can still acquire (the request itself may
			// exceed the limit; unavoidable for an unsplittable lead).
			console.warn(
				`fit check: single lead estimate ${estimate + FIXED_OVERHEAD_TOKENS} tokens exceeds TPM limit ${limits.tpmLimit}; sending as singleton sub-batch`,
			);
		}
		current.push(leads[i]);
		currentTokens += estimate;
	}
	flush();

	const verdicts = new Map<number, FitCheckVerdict>();
	const usage: FitCheckUsage = {
		model: FIT_CHECK_MODEL_ID,
		inputTokens: 0,
		outputTokens: 0,
		totalTokens: 0,
		costUsd: 0,
		durationMs: 0,
	};

	for (let i = 0; i < subBatches.length; i++) {
		// Sequential: each sub-batch waits for bucket capacity before its call,
		// which also keeps concurrent requests under the RPM limit.
		await acquireFitCheckCapacity({
			estimatedTokens: subBatchEstimates[i],
			limits,
		});
		const result = await runFitCheck({ prompt, leads: subBatches[i] });

		for (const [rowNum, verdict] of result.verdicts) {
			verdicts.set(rowNum, verdict);
		}
		usage.inputTokens += result.usage.inputTokens;
		usage.outputTokens += result.usage.outputTokens;
		usage.totalTokens += result.usage.totalTokens;
		usage.costUsd += result.usage.costUsd;
		// Calls are sequential, so durations sum to the wall-clock total.
		usage.durationMs += result.usage.durationMs;
	}

	return { verdicts, usage };
}

export async function runFitCheck(input: {
	prompt: string;
	leads: FitCheckLead[];
}): Promise<FitCheckResult> {
	const { leads, prompt } = input;

	// Google Decisions accepts at most 1,000 questions per request. With the
	// default LEAD_BATCH_SIZE of 120 this never triggers; it guards against
	// oversized env overrides.
	if (leads.length > 1000) {
		throw new Error(
			`fit check batch too large: ${leads.length} leads (max 1000 questions per request)`,
		);
	}

	if (leads.length === 0) {
		return {
			verdicts: new Map(),
			usage: {
				model: FIT_CHECK_MODEL_ID,
				inputTokens: 0,
				outputTokens: 0,
				totalTokens: 0,
				costUsd: 0,
				durationMs: 0,
			},
		};
	}

	const questions: Record<
		string,
		{
			type: "choice";
			instructions: string;
			criteria: typeof CRITERIA;
		}
	> = {};
	for (const lead of leads) {
		questions[String(lead.rowNum)] = {
			type: "choice",
			instructions: `${prompt}\n\nEvaluate the lead with rowNum ${lead.rowNum} from the state. Answer "fit" if the lead matches the criteria, or "no_fit" if it does not.`,
			criteria: CRITERIA,
		};
	}

	const startedAt = Date.now();
	const result = await decide({
		model: fitCheckModel(),
		// One JSON part per lead keeps the per-lead payloads independent.
		state: leads.map((lead) => ({
			type: "json" as const,
			value: {
				rowNum: lead.rowNum,
				fullName: lead.fullName,
				title: lead.title,
				organization: lead.organization,
				extra: lead.extra ?? {},
			},
		})),
		questions,
	});

	const inputTokens = result.usage.inputTokens ?? 0;
	const outputTokens = result.usage.outputTokens ?? 0;

	const verdicts = new Map<number, FitCheckVerdict>();
	for (const lead of leads) {
		const answer = result.answers[String(lead.rowNum)];
		if (answer.type === "choice") {
			verdicts.set(lead.rowNum, answer.choice);
		}
	}

	return {
		verdicts,
		usage: {
			model: FIT_CHECK_MODEL_ID,
			inputTokens,
			outputTokens,
			totalTokens: result.usage.totalTokens ?? inputTokens + outputTokens,
			costUsd: estimateFitCheckCostUsd({ inputTokens, outputTokens }),
			durationMs: Date.now() - startedAt,
		},
	};
}
