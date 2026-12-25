export type RAGContextType =
  | "GENERAL"
  | "THEORY_QUESTION"
  | "SIMULATION_SCENARIO";

export interface ChatTurnItem {
  role: "user" | "assistant";
  content: string;
}

export interface RAGChatRequest {
  message: string;
  contextType?: RAGContextType;
  contextRefId?: string;
  selectedAnswer?: string;
  licenseClass?: string;
  conversationHistory?: ChatTurnItem[];
  imageBase64?: string;
  imageMimeType?: string;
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
  validityStatus: "VALID" | "EXPIRED" | "AMENDED";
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
  imageUrl?: string | null;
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
  selectedAnswer?: string | null;
  provider?: string;
  modelUsed?: string;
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
  questionDetail?: QuestionDetailItem | null;
  selectedAnswer?: string | null;
}

export interface RAGQuotaResponse {
  userId: string;
  remainingDailyQueries: number;
  maxDailyQueries: number;
  rateLimitPerMinute: number;
  aiLocked?: boolean;
  aiLockPermanent?: boolean;
  aiLockExpiresAt?: string | null;
  aiLockReason?: string | null;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  imageDataUrl?: string;
  sources?: LegalSourceItem[];
  questionDetail?: QuestionDetailItem;
  selectedAnswer?: string | null;
  suggestedActions?: string[];
  isFallback?: boolean;
  provider?: string;
  modelUsed?: string;
  error?: string;
}
