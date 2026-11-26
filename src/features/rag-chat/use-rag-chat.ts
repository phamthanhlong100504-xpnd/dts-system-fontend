"use client";

import { useCallback, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { fetchRAGQuota, RAGApiError, sendRAGChatMessage } from "./rag-service";
import type { ChatMessage, RAGContextType, RAGQuotaResponse } from "./types";
import { useLicenseStore } from "@/stores/license-store";

export const ragKeys = {
  all: ["rag-chat"] as const,
  quota: () => [...ragKeys.all, "quota"] as const,
};

const INITIAL_MESSAGE: ChatMessage = {
  id: "welcome-msg",
  role: "assistant",
  content:
    "Chào bạn! Tôi là **Giảng viên AI DTS**, trợ lý học luật và giải đáp thắc mắc lý thuyết lái xe dựa trên Luật TTATGTĐB 2024 và Nghị định xử phạt.\n\nBạn có thể hỏi tôi bất kỳ điều gì: quy tắc nhường đường, mức phạt nồng độ cồn, hoặc nhập mã câu hỏi bạn vừa làm sai để tôi phân tích nhé!",
  timestamp: new Date().toISOString(),
  suggestedActions: [
    "Nồng độ cồn khi lái xe ô tô bị xử phạt thế nào?",
    "Giải thích quy tắc nhường đường tại nơi giao nhau",
    "Thế nào là hành vi bị nghiêm cấm trong Luật 2024?",
  ],
};

export function useRAGChat() {
  const queryClient = useQueryClient();
  const selectedLicense = useLicenseStore((state) => state.selectedLicense) || "B";

  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [isLoading, setIsLoading] = useState(false);
  const [contextType, setContextType] = useState<RAGContextType>("GENERAL");
  const [contextRefId, setContextRefId] = useState<string>("");

  // Lấy thông tin hạn mức câu hỏi (30 câu/ngày)
  const quotaQuery = useQuery({
    queryKey: ragKeys.quota(),
    queryFn: fetchRAGQuota,
    staleTime: 60 * 1000,
  });

  const sendMessage = useCallback(
    async (
      userText: string,
      customContext?: { contextType?: RAGContextType; contextRefId?: string }
    ) => {
      const text = userText.trim();
      if (!text || isLoading) return;

      const activeContextType = customContext?.contextType ?? contextType;
      const activeContextRefId = customContext?.contextRefId ?? contextRefId;

      const userMsgId = "user-" + Date.now();
      const newMsg: ChatMessage = {
        id: userMsgId,
        role: "user",
        content: text,
        timestamp: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, newMsg]);
      setIsLoading(true);

      try {
        const response = await sendRAGChatMessage({
          message: text,
          contextType: activeContextType,
          contextRefId: activeContextRefId ? activeContextRefId : undefined,
          licenseClass: selectedLicense,
        });

        const assistantMsg: ChatMessage = {
          id: "bot-" + Date.now(),
          role: "assistant",
          content: response.answer,
          timestamp: new Date().toISOString(),
          sources: response.sources,
          questionDetail: response.questionDetail,
          suggestedActions: response.suggestedActions,
          isFallback: response.isFallback,
        };

        setMessages((prev) => [...prev, assistantMsg]);

        // Cập nhật lại số lượt hỏi còn lại
        queryClient.setQueryData<RAGQuotaResponse>(ragKeys.quota(), (old) => {
          if (!old) return old;
          return {
            ...old,
            remainingDailyQueries: response.remainingDailyQueries,
          };
        });
      } catch (err) {
        let errorMsg = "Có lỗi xảy ra khi kết nối tới Trợ lý AI.";
        if (err instanceof RAGApiError) {
          errorMsg = err.message;
          if (err.status === 429) {
            toast.error("Hạn mức câu hỏi", { description: err.message });
          }
        }

        const errorResponse: ChatMessage = {
          id: "err-" + Date.now(),
          role: "assistant",
          content: `⚠️ **Thông báo:** ${errorMsg}`,
          timestamp: new Date().toISOString(),
          error: errorMsg,
        };
        setMessages((prev) => [...prev, errorResponse]);
      } finally {
        setIsLoading(false);
      }
    },
    [contextType, contextRefId, isLoading, queryClient, selectedLicense]
  );

  const clearChat = useCallback(() => {
    setMessages([INITIAL_MESSAGE]);
    setContextType("GENERAL");
    setContextRefId("");
  }, []);

  return {
    messages,
    isLoading,
    contextType,
    contextRefId,
    setContextType,
    setContextRefId,
    sendMessage,
    clearChat,
    quota: quotaQuery.data,
    refetchQuota: quotaQuery.refetch,
  };
}
