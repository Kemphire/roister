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

export const ICP_DOC_TOPIC = "icp-doc-process";

export const LEADS_CSV_TOPIC = "leads-csv-process";
