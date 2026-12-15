import axios, { AxiosError } from "axios";
import { getAccessToken, useAuthStore } from "@/stores/auth-store";
import type { RAGChatHistoryItem, RAGChatRequest, RAGChatResponse, RAGQuotaResponse } from "./types";

const RAG_BASE_URL = "/api/learning-intelligence/v1/rag";

const instance = axios.create({
  baseURL: RAG_BASE_URL,
  timeout: 60_000,
});

instance.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) {
    if (config.headers && typeof config.headers.set === "function") {
      config.headers.set("Authorization", `Bearer ${token}`);
    } else {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }

  const user = useAuthStore.getState().user;
  // Gắn X-User-Id từ user đã đăng nhập, nếu chưa có thì dùng UUID định danh thiết bị
  const userId = user?.id || "a0fb5f50-826d-4ea4-8b33-ca5d6fa6b639";
  if (config.headers && typeof config.headers.set === "function") {
    config.headers.set("X-User-Id", userId);
  } else {
    config.headers["X-User-Id"] = userId;
  }

  return config;
});

export class RAGApiError extends Error {
  status?: number;
  remainingDailyQueries?: number;
  code?: string;

  constructor(message: string, status?: number, remainingDailyQueries?: number, code?: string) {
    super(message);
    this.name = "RAGApiError";
    this.status = status;
    this.remainingDailyQueries = remainingDailyQueries;
    this.code = code;
  }
}

export async function sendRAGChatMessage(request: RAGChatRequest): Promise<RAGChatResponse> {
  try {
    const res = await instance.post<RAGChatResponse>("/chat", request);
    const data = res.data;
    return {
      ...data,
      isFallback: data.isFallback ?? data.fallback ?? false,
    };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ message?: string; error?: string }>;
      const status = axiosError.response?.status;
      const errCode = axiosError.response?.data?.error;
      if (status === 403 && errCode === "USER_AI_BLOCKED") {
        throw new RAGApiError(
          axiosError.response?.data?.message || "Tài khoản của bạn đang bị khóa quyền sử dụng Trợ lý AI.",
          403,
          0,
          "USER_AI_BLOCKED"
        );
      }
      if (status === 429) {
        throw new RAGApiError(
          "Bạn đã gửi câu hỏi quá nhanh (tối đa 5 câu/phút) hoặc đã hết hạn mức 30 câu hỏi miễn phí hôm nay. Vui lòng thử lại vào ngày mai!",
          429,
          0
        );
      }
      if (status === 400) {
        throw new RAGApiError(
          axiosError.response?.data?.message || "Câu hỏi không hợp lệ (tối đa 500 ký tự).",
          400
        );
      }

      throw new RAGApiError(
        axiosError.response?.data?.message || "Không thể kết nối đến Trợ lý Giảng viên DTS AI lúc này.",
        status
      );
    }
    throw error;
  }
}

export async function fetchRAGQuota(): Promise<RAGQuotaResponse> {
  try {
    const res = await instance.get<RAGQuotaResponse>("/quota");
    return res.data;
  } catch (error) {
    console.warn("Không thể lấy quota RAG từ backend, dùng mặc định:", error);
    return {
      userId: useAuthStore.getState().user?.id || "a0fb5f50-826d-4ea4-8b33-ca5d6fa6b639",
      remainingDailyQueries: 30,
      maxDailyQueries: 30,
      rateLimitPerMinute: 5,
    };
  }
}

export async function fetchRAGHistory(limit = 50): Promise<RAGChatHistoryItem[]> {
  try {
    const res = await instance.get<RAGChatHistoryItem[]>("/history", { params: { limit } });
    return Array.isArray(res.data) ? res.data : [];
  } catch (error) {
    console.warn("Không thể tải lịch sử chat RAG:", error);
    return [];
  }
}

export async function deleteRAGHistoryItem(historyId: string): Promise<void> {
  await instance.delete(`/history/${historyId}`);
}

export async function clearRAGHistory(): Promise<void> {
  await instance.delete("/history");
}
