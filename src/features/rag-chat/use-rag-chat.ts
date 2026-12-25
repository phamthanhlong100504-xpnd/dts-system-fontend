"use client";

import { useCallback } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  clearRAGHistory,
  deleteRAGHistoryItem,
  fetchRAGHistory,
  fetchRAGQuota,
  RAGApiError,
  sendRAGChatMessage,
} from "./rag-service";
import type {
  ChatMessage,
  ChatTurnItem,
  RAGChatHistoryItem,
  RAGContextType,
  RAGQuotaResponse,
} from "./types";
import { useLicenseStore } from "@/stores/license-store";
import { useRAGStore } from "./rag-store";

export const ragKeys = {
  all: ["rag-chat"] as const,
  quota: () => [...ragKeys.all, "quota"] as const,
  history: () => [...ragKeys.all, "history"] as const,
};

export function shouldShowQuestionDetail(messages: ChatMessage[], index: number): boolean {
  const currentDetail = messages[index]?.questionDetail;
  if (!currentDetail) return false;
  for (let i = index - 1; i >= 0; i--) {
    const prevDetail = messages[i]?.questionDetail;
    if (prevDetail) {
      return prevDetail.questionId !== currentDetail.questionId;
    }
  }
  return true;
}

export function useRAGChat() {
  const queryClient = useQueryClient();
  const selectedLicense = useLicenseStore((state) => state.selectedLicense) || "B";

  const messages = useRAGStore((state) => state.messages);
  const isLoading = useRAGStore((state) => state.isLoading);
  const selectedHistoryId = useRAGStore((state) => state.selectedHistoryId);
  const contextType = useRAGStore((state) => state.contextType);
  const contextRefId = useRAGStore((state) => state.contextRefId);
  const setContextType = useRAGStore((state) => state.setContextType);
  const setContextRefId = useRAGStore((state) => state.setContextRefId);
  const setContext = useRAGStore((state) => state.setContext);
  const clearContext = useRAGStore((state) => state.clearContext);
  const setMessages = useRAGStore((state) => state.setMessages);
  const setSelectedHistoryId = useRAGStore((state) => state.setSelectedHistoryId);
  const setIsLoading = useRAGStore((state) => state.setIsLoading);
  const resetConversation = useRAGStore((state) => state.resetConversation);

  const quotaQuery = useQuery({
    queryKey: ragKeys.quota(),
    queryFn: fetchRAGQuota,
    staleTime: 60 * 1000,
  });

  const historyQuery = useQuery({
    queryKey: ragKeys.history(),
    queryFn: () => fetchRAGHistory(50),
    staleTime: 30 * 1000,
  });

  const sendMessage = useCallback(
    async (
      userText: string,
      customContext?: {
        contextType?: RAGContextType;
        contextRefId?: string;
        selectedAnswer?: string;
        imageBase64?: string;
        imageMimeType?: string;
        imageDataUrl?: string;
      }
    ) => {
      const text = userText.trim() || (customContext?.imageBase64 ? "Ảnh này là biển báo gì và ý nghĩa, quy định xử phạt thế nào?" : "");
      const currentState = useRAGStore.getState();
      if (!text || currentState.isLoading) return;

      const activeContextType = customContext?.contextType ?? currentState.contextType;
      const activeContextRefId = customContext?.contextRefId ?? currentState.contextRefId;
      const activeSelectedAnswer =
        customContext?.selectedAnswer ?? currentState.selectedAnswer;

      const userMsgId = "user-" + Date.now();
      const newMsg: ChatMessage = {
        id: userMsgId,
        role: "user",
        content: text,
        timestamp: new Date().toISOString(),
        imageDataUrl: customContext?.imageDataUrl,
      };

      const recentHistory: ChatTurnItem[] = currentState.messages
        .filter(
          (m) =>
            m.id !== "welcome-msg" &&
            !m.id.startsWith("err-") &&
            !m.error &&
            (m.role === "user" || m.role === "assistant") &&
            m.content.trim().length > 0
        )
        .slice(-6)
        .map((m) => ({
          role: m.role,
          content: m.content.trim().slice(0, m.role === "assistant" ? 600 : 500),
        }));

      setSelectedHistoryId(null);
      setMessages((prev) => [...prev, newMsg]);
      setIsLoading(true);

      try {
        const response = await sendRAGChatMessage({
          message: text,
          contextType: activeContextType,
          contextRefId: activeContextRefId ? activeContextRefId : undefined,
          selectedAnswer:
            activeContextType === "THEORY_QUESTION" && activeSelectedAnswer
              ? activeSelectedAnswer
              : undefined,
          licenseClass: selectedLicense,
          conversationHistory: recentHistory.length > 0 ? recentHistory : undefined,
          imageBase64: customContext?.imageBase64,
          imageMimeType: customContext?.imageMimeType,
        });

        const resolvedSelectedAnswer =
          response.selectedAnswer ??
          (activeContextType === "THEORY_QUESTION" && activeSelectedAnswer
            ? activeSelectedAnswer.trim().toUpperCase()
            : undefined);

        const assistantMsg: ChatMessage = {
          id: "bot-" + Date.now(),
          role: "assistant",
          content: response.answer,
          timestamp: new Date().toISOString(),
          sources: response.sources,
          questionDetail: response.questionDetail,
          selectedAnswer: resolvedSelectedAnswer,
          suggestedActions: response.suggestedActions,
          isFallback: response.isFallback,
          provider: response.provider,
          modelUsed: response.modelUsed,
        };

        setMessages((prev) => [...prev, assistantMsg]);
        if (response.historyId) {
          setSelectedHistoryId(response.historyId);
        }

        queryClient.setQueryData<RAGQuotaResponse>(ragKeys.quota(), (old) => {
          if (!old) return old;
          return {
            ...old,
            remainingDailyQueries: response.remainingDailyQueries,
          };
        });
        queryClient.invalidateQueries({ queryKey: ragKeys.history() });
      } catch (err) {
        let errorMsg = "Có lỗi xảy ra khi kết nối tới Trợ lý AI.";
        if (err instanceof RAGApiError) {
          errorMsg = err.message;
          if (err.code === "USER_AI_BLOCKED") {
            toast.error("Quyền AI đang bị khóa", { description: err.message });
            queryClient.invalidateQueries({ queryKey: ragKeys.quota() });
          } else if (err.status === 429) {
            toast.error("Hạn mức câu hỏi", { description: err.message });
          } else {
            toast.error("Lỗi AI Service", { description: err.message });
          }
        } else {
          toast.error("Lỗi kết nối", {
            description: "Không thể kết nối đến máy chủ AI RAG.",
          });
        }

        const errorResponseMsg: ChatMessage = {
          id: "err-" + Date.now(),
          role: "assistant",
          content: `⚠️ **Thông báo:** ${errorMsg}\n\nVui lòng thử lại sau ít phút hoặc chọn câu hỏi khác.`,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, errorResponseMsg]);
      } finally {
        setIsLoading(false);
      }
    },
    [selectedLicense, queryClient, setIsLoading, setMessages, setSelectedHistoryId]
  );

  const selectHistoryItem = useCallback(
    (item: RAGChatHistoryItem) => {
      setSelectedHistoryId(item.id);
      setMessages([
        {
          id: `hist-u-${item.id}`,
          role: "user",
          content: item.question,
          timestamp: item.createdAt,
        },
        {
          id: `hist-a-${item.id}`,
          role: "assistant",
          content: item.answer,
          timestamp: item.createdAt,
          sources: item.sources,
          questionDetail: item.questionDetail ?? undefined,
          selectedAnswer: item.selectedAnswer ?? undefined,
          isFallback: item.isFallback,
        },
      ]);
      if (item.contextType === "THEORY_QUESTION" && item.contextRefId) {
        setContext("THEORY_QUESTION", item.contextRefId, item.selectedAnswer ?? "");
      } else {
        clearContext();
      }
    },
    [clearContext, setContext, setMessages, setSelectedHistoryId]
  );

  const clearChat = useCallback(() => {
    resetConversation();
  }, [resetConversation]);

  const deleteHistoryItem = useCallback(
    async (historyId: string) => {
      try {
        await deleteRAGHistoryItem(historyId);
        queryClient.setQueryData<RAGChatHistoryItem[]>(ragKeys.history(), (old) =>
          old ? old.filter((item) => item.id !== historyId) : []
        );
        if (useRAGStore.getState().selectedHistoryId === historyId) {
          resetConversation();
        }
        toast.success("Đã xóa câu hỏi khỏi lịch sử");
      } catch {
        toast.error("Không thể xóa mục lịch sử lúc này");
      }
    },
    [queryClient, resetConversation]
  );

  const clearAllHistory = useCallback(async () => {
    try {
      await clearRAGHistory();
      queryClient.setQueryData<RAGChatHistoryItem[]>(ragKeys.history(), []);
      resetConversation();
      toast.success("Đã xóa toàn bộ lịch sử hỏi đáp");
    } catch {
      toast.error("Không thể xóa lịch sử lúc này");
    }
  }, [queryClient, resetConversation]);

  return {
    messages,
    isLoading,
    contextType,
    contextRefId,
    setContextType,
    setContextRefId,
    clearContext,
    sendMessage,
    clearChat,
    quota: quotaQuery.data,
    history: historyQuery.data ?? [],
    isHistoryLoading: historyQuery.isLoading,
    selectedHistoryId,
    selectHistoryItem,
    deleteHistoryItem,
    clearAllHistory,
  };
}
