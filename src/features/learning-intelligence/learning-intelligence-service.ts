import axios, { AxiosRequestConfig, AxiosResponse } from "axios";
import { getAccessToken, useAuthStore } from "@/stores/auth-store";
import { practiceApi } from "@/lib/api";
import { unwrap, ApiEnvelope } from "@/lib/api/envelope";
import type { Question } from "@/features/practice/practice-service";
import type {
  LearnerProfileResponse,
  SimulationPlaylistResponse,
  RecommendationsResponse,
  DueReviewsResponse,
  StudyPlanItem,
  StartPlanSessionResponse,
} from "./types";

const BASE_URL = "/api/learning-intelligence/v1";

const instance = axios.create({
  baseURL: BASE_URL,
  timeout: 30_000,
});

instance.interceptors.request.use((config) => {
  // 1. Gắn Bearer Token
  const token = getAccessToken();
  if (token) {
    if (config.headers && typeof config.headers.set === "function") {
      config.headers.set("Authorization", `Bearer ${token}`);
    } else {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }

  // 2. Gắn X-User-Id từ auth store (đảm bảo gọi thẳng lên service AI không bị thiếu userId)
  const user = useAuthStore.getState().user;
  if (user?.id) {
    if (config.headers && typeof config.headers.set === "function") {
      config.headers.set("X-User-Id", user.id);
    } else {
      config.headers["X-User-Id"] = user.id;
    }
  }

  return config;
});

instance.interceptors.response.use(
  (response: AxiosResponse) => {
    // Nếu backend bọc ApiEnvelope thì unwrap, nếu trả raw object thì giữ nguyên
    response.data = unwrap(response.data as ApiEnvelope<unknown>);
    return response;
  },
  (error) => Promise.reject(error)
);

export const learningIntelligenceApi = {
  get: <T>(url: string, config?: AxiosRequestConfig) =>
    instance.get<T>(url, config).then((res) => res.data as T),
  post: <T>(url: string, data?: unknown, config?: AxiosRequestConfig) =>
    instance.post<T>(url, data, config).then((res) => res.data as T),
};

export async function fetchLearnerProfile(licenseClass = "B2"): Promise<LearnerProfileResponse> {
  return learningIntelligenceApi.get<LearnerProfileResponse>(
    `/me/profile?licenseClass=${encodeURIComponent(licenseClass)}`
  );
}

export const MP4_BANK = "dts-simulation-120-mp4-v2";

export async function fetchWeakestSimulationPlaylist(
  userId: string,
  licenseClass: string,
  limit: number
): Promise<SimulationPlaylistResponse> {
  const result = await learningIntelligenceApi.post<SimulationPlaylistResponse>(
    "/me/simulation-playlists",
    { licenseClass, limit, bankVersion: MP4_BANK }
  );
  if (result.userId !== userId || result.licenseClass !== licenseClass || result.bankVersion !== MP4_BANK) {
    throw new Error("Danh sách gợi ý chưa khớp với hồ sơ đang chọn.");
  }
  return result;
}

export async function fetchDueReviews(licenseClass = "B2"): Promise<DueReviewsResponse> {
  return learningIntelligenceApi.get<DueReviewsResponse>(
    `/me/reviews/due?licenseClass=${encodeURIComponent(licenseClass)}`
  );
}

export async function fetchAdaptiveRecommendations(
  licenseClass = "B2",
  limit = 5
): Promise<RecommendationsResponse> {
  return learningIntelligenceApi.get<RecommendationsResponse>(
    `/me/recommendations?licenseClass=${encodeURIComponent(licenseClass)}&limit=${limit}`
  );
}

export async function createStudyPlan(
  licenseClass = "B2",
  targetQuestionCount = 20
): Promise<StudyPlanItem> {
  return learningIntelligenceApi.post<StudyPlanItem>("/me/plans", {
    licenseClass,
    targetQuestionCount,
  });
}

export async function startStudyPlanSession(
  planId: string,
  idempotencyKey?: string
): Promise<StartPlanSessionResponse> {
  return learningIntelligenceApi.post<StartPlanSessionResponse>(
    `/me/plans/${encodeURIComponent(planId)}/start`,
    {},
    idempotencyKey
      ? { headers: { "X-Idempotency-Key": idempotencyKey } }
      : undefined
  );
}

export async function fetchPracticeQuestionById(
  questionId: number
): Promise<Question | null> {
  try {
    return await practiceApi.get<Question>(`/v1/questions/${questionId}`);
  } catch {
    return null;
  }
}

/**
 * Tự động đồng bộ kết quả bài thi từ Frontend sang AI Service
 * (Giúp hệ thống tự động cập nhật ngay lập tức sau mỗi lượt thi mà không cần chờ Kafka hay Postman)
 */
export async function syncExamAttemptToAi(payload: {
  userId: string;
  licenseClass: string;
  bankVersion?: string;
  activityType?: "THEORY_EXAM" | "THEORY_PRACTICE" | "SIMULATION";
  sessionId?: string;
  items: Array<{
    practiceQuestionId?: number;
    scenarioNumber?: number;
    scenarioId?: string;
    score?: number;
    outcome?: "CORRECT" | "INCORRECT" | "UNANSWERED";
    sourceOutcomeKey: string;
  }>;
}) {
  return learningIntelligenceApi.post("/internal/mock/batch-events", {
    eventId: crypto.randomUUID(),
    eventType: "EXAM_ATTEMPT_SUBMITTED",
    schemaVersion: 1,
    sourceService: "dts-system-fontend",
    occurredAt: new Date().toISOString(),
    userId: payload.userId,
    licenseClass: payload.licenseClass || "B2",
    bankVersion: payload.bankVersion || "dts-2026-600-v1",
    activityType: payload.activityType || "THEORY_EXAM",
    sessionId: payload.sessionId || crypto.randomUUID(),
    items: payload.items.map((item) => ({
      sourceOutcomeKey: item.sourceOutcomeKey || crypto.randomUUID(),
      practiceQuestionId: item.practiceQuestionId,
      scenarioNumber: item.scenarioNumber,
      scenarioId: item.scenarioId,
      score: item.score,
      outcome: item.outcome || (item.score && item.score >= 3 ? "CORRECT" : "INCORRECT"),
      answeredAt: new Date().toISOString(),
    })),
  });
}
