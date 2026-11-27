import { create } from "zustand";
import type { RAGContextType } from "./types";

interface RAGStoreState {
  isOpen: boolean;
  contextType: RAGContextType;
  contextRefId: string;
  autoPrompt?: string | null;

  setIsOpen: (isOpen: boolean) => void;
  openWithQuestion: (questionId: number | string, questionText?: string) => void;
  openWithSkill: (skillCode: string) => void;
  openGeneral: () => void;
  setContext: (type: RAGContextType, refId: string) => void;
  setContextType: (type: RAGContextType) => void;
  setContextRefId: (refId: string) => void;
  clearContext: () => void;
}

export const useRAGStore = create<RAGStoreState>((set) => ({
  isOpen: false,
  contextType: "GENERAL",
  contextRefId: "",
  autoPrompt: null,

  setIsOpen: (isOpen) => set({ isOpen }),

  openWithQuestion: (questionId, questionText) => {
    set({
      isOpen: true,
      contextType: "THEORY_QUESTION",
      contextRefId: String(questionId),
      autoPrompt: questionText
        ? `Tại sao câu hỏi "${questionText.slice(0, 70)}..." tôi lại chọn sai? Giảng viên hãy phân tích lý do và trích dẫn điều luật liên quan giúp tôi.`
        : `Tại sao câu hỏi #${questionId} tôi lại chọn sai? Giảng viên hãy phân tích lý do và trích dẫn điều luật liên quan giúp tôi.`,
    });
  },

  openWithSkill: (skillCode) => {
    set({
      isOpen: true,
      contextType: "THEORY_SKILL",
      contextRefId: skillCode,
      autoPrompt: "Giải thích chi tiết về quy tắc và mẹo ghi nhớ cho chủ đề kỹ năng này.",
    });
  },

  openGeneral: () => {
    set({
      isOpen: true,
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
