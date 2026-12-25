import { create } from "zustand";
import type { ChatMessage, RAGContextType } from "./types";

interface OpenWithQuestionOptions {
  selectedAnswer?: string;
  isCorrect?: boolean;
}

export function createInitialRAGMessage(): ChatMessage {
  return {
    id: "welcome-msg",
    role: "assistant",
    content:
      "Chào bạn! Tôi là **Giảng viên AI DTS**, trợ lý chuyên giải đáp quy định pháp luật giao thông dựa trên **Luật TTATGTĐB 2024 (36/2024/QH15)**, **Nghị định 168/2024/NĐ-CP** và **Thông tư 38/2024/TT-BGTVT**.\n\nBạn có thể đặt bất kỳ câu hỏi nào về luật giao thông, mức xử phạt, hoặc chọn câu hỏi mẫu bên dưới để bắt đầu!",
    timestamp: new Date().toISOString(),
    suggestedActions: [
      "Nồng độ cồn khi lái xe ô tô bị xử phạt thế nào?",
      "Giải thích quy tắc nhường đường tại nơi giao nhau",
      "Thế nào là hành vi bị nghiêm cấm trong Luật 2024?",
    ],
  };
}

function buildQuestionPrompt(
  questionId: number | string,
  questionText?: string,
  options?: OpenWithQuestionOptions
): string {
  const label = questionText ? `câu hỏi "${questionText.slice(0, 70)}..."` : `câu hỏi #${questionId}`;
  if (options?.isCorrect === false && options.selectedAnswer) {
    return `Tôi chọn đáp án ${options.selectedAnswer} cho ${label} nhưng bị sai. Giảng viên giải thích giúp tôi vì sao sai và trích dẫn điều luật liên quan?`;
  }
  if (options?.isCorrect === false) {
    return `Tại sao ${label} tôi lại chọn sai? Giảng viên hãy phân tích lý do và trích dẫn điều luật liên quan giúp tôi.`;
  }
  if (options?.isCorrect === true && options.selectedAnswer) {
    return `Tôi đã chọn đúng đáp án ${options.selectedAnswer} cho ${label}. Giảng viên giải thích giúp tôi cơ sở pháp lý và trích dẫn điều luật liên quan để nhớ lâu hơn?`;
  }
  if (options?.isCorrect === true) {
    return `Tôi đã chọn đúng ${label}. Giảng viên giải thích giúp tôi cơ sở pháp lý và trích dẫn điều luật liên quan để nhớ lâu hơn?`;
  }
  return `Giảng viên giải thích giúp tôi đáp án đúng của ${label} và trích dẫn điều luật liên quan nhé.`;
}

interface RAGStoreState {
  isOpen: boolean;
  isPillHidden: boolean;
  contextType: RAGContextType;
  contextRefId: string;
  selectedAnswer: string;
  autoPrompt?: string | null;
  messages: ChatMessage[];
  selectedHistoryId: string | null;
  isLoading: boolean;

  setIsOpen: (isOpen: boolean) => void;
  setPillHidden: (isPillHidden: boolean) => void;
  setMessages: (updater: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])) => void;
  setSelectedHistoryId: (id: string | null) => void;
  setIsLoading: (loading: boolean) => void;
  resetConversation: () => void;
  openWithQuestion: (
    questionId: number | string,
    questionText?: string,
    options?: OpenWithQuestionOptions
  ) => void;
  openGeneral: () => void;
  setContext: (type: RAGContextType, refId: string, selectedAnswer?: string) => void;
  setContextType: (type: RAGContextType) => void;
  setContextRefId: (refId: string) => void;
  clearContext: () => void;
}

export const useRAGStore = create<RAGStoreState>((set) => ({
  isOpen: false,
  isPillHidden: false,
  contextType: "GENERAL",
  contextRefId: "",
  selectedAnswer: "",
  autoPrompt: null,
  messages: [createInitialRAGMessage()],
  selectedHistoryId: null,
  isLoading: false,

  setIsOpen: (isOpen) => set((state) => ({ isOpen, isPillHidden: isOpen ? false : state.isPillHidden })),
  setPillHidden: (isPillHidden) => set({ isPillHidden }),

  setMessages: (updater) =>
    set((state) => ({
      messages: typeof updater === "function" ? updater(state.messages) : updater,
    })),

  setSelectedHistoryId: (selectedHistoryId) => set({ selectedHistoryId }),
  setIsLoading: (isLoading) => set({ isLoading }),

  resetConversation: () =>
    set({
      messages: [createInitialRAGMessage()],
      selectedHistoryId: null,
      contextType: "GENERAL",
      contextRefId: "",
      selectedAnswer: "",
      autoPrompt: null,
    }),

  openWithQuestion: (questionId, questionText, options) => {
    set({
      isOpen: true,
      isPillHidden: false,
      contextType: "THEORY_QUESTION",
      contextRefId: String(questionId),
      selectedAnswer: options?.selectedAnswer ?? "",
      autoPrompt: buildQuestionPrompt(questionId, questionText, options),
      messages: [],
      selectedHistoryId: null,
    });
  },

  openGeneral: () => {
    set({
      isOpen: true,
      isPillHidden: false,
      contextType: "GENERAL",
      contextRefId: "",
      selectedAnswer: "",
      autoPrompt: null,
    });
  },

  setContext: (type, refId, selectedAnswer = "") =>
    set({ contextType: type, contextRefId: refId, selectedAnswer }),

  setContextType: (type) =>
    set((state) => ({
      contextType: type,
      contextRefId: type === "GENERAL" ? "" : state.contextRefId,
      selectedAnswer: type === "THEORY_QUESTION" ? state.selectedAnswer : "",
    })),

  setContextRefId: (refId) => set({ contextRefId: refId }),

  clearContext: () => set({ contextType: "GENERAL", contextRefId: "", selectedAnswer: "", autoPrompt: null }),
}));
