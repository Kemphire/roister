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
