export type RAGContextType =
  | "GENERAL"
  | "THEORY_QUESTION"
  | "SIMULATION_SCENARIO";

export interface RAGChatRequest {
  message: string;
  contextType?: RAGContextType;
  contextRefId?: string;
  selectedAnswer?: string;
  licenseClass?: string;
}

export interface LegalSourceItem {
  sourceId: string;
  documentTitle: string;
  documentNumber: string;
  chapter: string;
  article: string;
  clause: string;
  point?: string;
  citation: string;
  snippet: string;
  validityStatus: "VALID" | "EXPIRED";
}

export interface QuestionOption {
  label: string;
  text: string;
}

export interface QuestionDetailItem {
  questionId: number;
  sourceQuestionId: number;
  chapter: number;
  questionText: string;
  options: QuestionOption[];
  correctAnswer: string;
  isCritical: boolean;
  explanation: string;
  skillCode?: string;
  skillName?: string;
}

export interface RAGChatResponse {
  historyId?: string;
  answer: string;
  sources: LegalSourceItem[];
  contextUsed: string;
  remainingDailyQueries: number;
  isFallback?: boolean;
  fallback?: boolean;
  suggestedActions: string[];
  questionDetail?: QuestionDetailItem;
}

export interface RAGChatHistoryItem {
  id: string;
  question: string;
  answer: string;
  sources: LegalSourceItem[];
  contextType: string;
  contextRefId?: string | null;
  isFallback?: boolean;
  createdAt: string;
}

export interface RAGQuotaResponse {
  userId: string;
  remainingDailyQueries: number;
  maxDailyQueries: number;
  rateLimitPerMinute: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  sources?: LegalSourceItem[];
  questionDetail?: QuestionDetailItem;
  suggestedActions?: string[];
  isFallback?: boolean;
  error?: string;
}
