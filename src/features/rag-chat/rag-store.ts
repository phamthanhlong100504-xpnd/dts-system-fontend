import { create } from "zustand";
import type { RAGContextType } from "./types";

interface OpenWithQuestionOptions {
  selectedAnswer?: string;
  isCorrect?: boolean;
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

  setIsOpen: (isOpen: boolean) => void;
  setPillHidden: (isPillHidden: boolean) => void;
  openWithQuestion: (
    questionId: number | string,
    questionText?: string,
    options?: OpenWithQuestionOptions
  ) => void;
  openGeneral: () => void;
  setContext: (type: RAGContextType, refId: string) => void;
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

  setIsOpen: (isOpen) => set((state) => ({ isOpen, isPillHidden: isOpen ? false : state.isPillHidden })),
  setPillHidden: (isPillHidden) => set({ isPillHidden }),

  openWithQuestion: (questionId, questionText, options) => {
    set({
      isOpen: true,
      isPillHidden: false,
      contextType: "THEORY_QUESTION",
      contextRefId: String(questionId),
      selectedAnswer: options?.selectedAnswer ?? "",
      autoPrompt: buildQuestionPrompt(questionId, questionText, options),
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

  setContext: (type, refId) => set({ contextType: type, contextRefId: refId, selectedAnswer: "" }),

  setContextType: (type) =>
    set((state) => ({
      contextType: type,
      contextRefId: type === "GENERAL" ? "" : state.contextRefId,
      selectedAnswer: type === "THEORY_QUESTION" ? state.selectedAnswer : "",
    })),

  setContextRefId: (refId) => set({ contextRefId: refId }),

  clearContext: () => set({ contextType: "GENERAL", contextRefId: "", selectedAnswer: "", autoPrompt: null }),
}));
