import { create } from "zustand";
import type { RAGContextType } from "./types";

interface RAGStoreState {
  isOpen: boolean;
  isPillHidden: boolean;
  contextType: RAGContextType;
  contextRefId: string;
  autoPrompt?: string | null;

  setIsOpen: (isOpen: boolean) => void;
  setPillHidden: (isPillHidden: boolean) => void;
  openWithQuestion: (questionId: number | string, questionText?: string) => void;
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
  autoPrompt: null,

  setIsOpen: (isOpen) => set((state) => ({ isOpen, isPillHidden: isOpen ? false : state.isPillHidden })),
  setPillHidden: (isPillHidden) => set({ isPillHidden }),

  openWithQuestion: (questionId, questionText) => {
    set({
      isOpen: true,
      isPillHidden: false,
      contextType: "THEORY_QUESTION",
      contextRefId: String(questionId),
      autoPrompt: questionText
        ? `Tại sao câu hỏi "${questionText.slice(0, 70)}..." tôi lại chọn sai? Giảng viên hãy phân tích lý do và trích dẫn điều luật liên quan giúp tôi.`
        : `Tại sao câu hỏi #${questionId} tôi lại chọn sai? Giảng viên hãy phân tích lý do và trích dẫn điều luật liên quan giúp tôi.`,
    });
  },

  openGeneral: () => {
    set({
      isOpen: true,
      isPillHidden: false,
      contextType: "GENERAL",
      contextRefId: "",
      autoPrompt: null,
    });
  },

  setContext: (type, refId) => set({ contextType: type, contextRefId: refId }),

  setContextType: (type) =>
    set((state) => ({
      contextType: type,
      contextRefId: type === "GENERAL" ? "" : state.contextRefId,
    })),

  setContextRefId: (refId) => set({ contextRefId: refId }),

  clearContext: () => set({ contextType: "GENERAL", contextRefId: "", autoPrompt: null }),
}));
