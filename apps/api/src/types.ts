import type { Readable } from "node:stream";
export type OAuthFlow = {
  state: string;
  nonce: string;
  verifier: string;
  createdAt: number;
};
export type GoogleIdentity = {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
};
export interface GoogleProvider {
  authorizationUrl(flow: OAuthFlow): string;
  verify(code: string, flow: OAuthFlow): Promise<GoogleIdentity>;
}
export type CloudAsset = {
  assetId: string;
  publicId: string;
  resourceType: "raw";
  deliveryType: "authenticated";
};
export interface PaperStorage {
  save(
    bytes: Buffer,
    extension: string,
    userId: string,
    paperId: string,
  ): Promise<CloudAsset>;
  open(asset: CloudAsset): Promise<{ stream: Readable; size?: number }>;
  remove(asset: CloudAsset): Promise<void>;
}
export type AiRole = "system" | "user" | "assistant";
export type AiContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };
export type AiMessage = {
  role: AiRole;
  content: string | AiContentPart[];
};
export type PaperAnalysisResult = {
  summary: string;
  difficulty: "Easy" | "Moderate" | "Challenging";
  highYieldTopics: string[];
  keyQuestions: Array<{ question: string; topic?: string; marks?: number }>;
  studyRecommendations: string[];
};
export type SuggestedBlock = {
  subject: string;
  title: string;
  minutes: number;
  kind: "Learn" | "Practise" | "Recall" | "Past paper";
  reason: string;
};
export type SuggestedPlanResult = {
  summary: string;
  rationale: string;
  blocks: SuggestedBlock[];
};
export type ExtractedSyllabusUnit = {
  title: string;
  topics: Array<{ title: string; high: boolean }>;
};
export type ExtractedSyllabusResult = {
  subjectName: string;
  courseCode?: string;
  units: ExtractedSyllabusUnit[];
  summary: string;
};
export type PlannerSubjectSummary = {
  name: string;
  code: string;
  short: string;
  examDate?: string;
  daysRemaining?: number | null;
  totalTopics: number;
  readyTopics: number;
  revisingTopics: number;
  unreadTopics: number;
  lowReadinessTopics: string[];
  units?: Array<{
    title: string;
    readyCount: number;
    totalCount: number;
    topics: Array<{
      title: string;
      status: "Ready" | "Revising" | "Unread";
      high: boolean;
    }>;
  }>;
};
export type PlannerPaperContext = {
  id?: string;
  semester?: number;
  title: string;
  subjectName: string;
  courseCode: string;
  examYear: string;
  paperType: string;
  contentType?: string;
  extractedText?: string;
  aiAnalysis?: PaperAnalysisResult | null;
};
export type PlannerContext = {
  activeSemester?: number;
  sessionName?: string;
  subjects?: PlannerSubjectSummary[];
  recentPapers?: PlannerPaperContext[];
  activeTab?: string;
};
export interface AiService {
  isConfigured(): boolean;
  providerName: "groq" | "ollama" | "disabled";
  streamChat(
    messages: AiMessage[],
    onChunk: (text: string) => void,
    signal?: AbortSignal,
  ): Promise<void>;
  complete(
    messages: AiMessage[],
    options?: { jsonMode?: boolean; signal?: AbortSignal; model?: string },
  ): Promise<string>;
  analyzePaper(
    paperBuffer: Buffer,
    contentType: string,
    metadata: {
      title: string;
      subjectName?: string;
      courseCode?: string;
      examYear?: string;
      paperType?: string;
      extractedText?: string;
    },
    signal?: AbortSignal,
  ): Promise<PaperAnalysisResult>;
  extractSyllabus(
    paperBuffer: Buffer,
    contentType: string,
    metadata: {
      title: string;
      subjectName?: string;
      courseCode?: string;
      extractedText?: string;
    },
    signal?: AbortSignal,
  ): Promise<ExtractedSyllabusResult>;
  suggestPlan(
    context: PlannerContext,
    availableMinutes: number,
    targetDate?: string,
    focusSubject?: string,
    signal?: AbortSignal,
  ): Promise<SuggestedPlanResult>;
  buildSystemPrompt(context: PlannerContext): string;
}
declare module "express-session" {
  interface SessionData {
    userId?: string;
    oauth?: OAuthFlow;
    oauthFlows?: OAuthFlow[];
  }
}
