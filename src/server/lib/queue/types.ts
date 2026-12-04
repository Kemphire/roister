export type IcpDocJob = {
	icpDocId: string;
	campaignId: string;
	pdfKey: string;
	pdfUrl: string;
};

export type LeadsCsvJob = {
	leadDocId: string;
	campaignId: string;
	fileKey: string;
	fileUrl: string;
};

export type PromptGenJob = {
	campaignId: string;
	icpDocId: string;
};

export type PreprocessJob = {
	campaignId: string;
	fromRow: number;
	toRow: number;
};

export type CompanyFitJob = {
	campaignId: string;
	fromRow: number;
	toRow: number;
};

export type TitleFitJob = {
	campaignId: string;
	fromRow: number;
	toRow: number;
};

export type PostFitCheckJob = {
	campaignId: string;
	fromRow: number;
	toRow: number;
};

export const ICP_DOC_TOPIC = "icp-doc-process";

export const LEADS_CSV_TOPIC = "leads-csv-process";

export const PROMPT_GEN_TOPIC = "prompt-gen-process";

export const PREPROCESS_TOPIC = "preprocess-lead-process";

export const COMPANY_FIT_TOPIC = "company-fit-process";

export const TITLE_FIT_TOPIC = "title-fit-process";

export const POST_FIT_CHECK_TOPIC = "post-fit-check-process";
