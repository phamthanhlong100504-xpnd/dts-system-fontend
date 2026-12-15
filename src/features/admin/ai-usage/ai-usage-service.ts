import axios, { AxiosError } from "axios";
import { getAccessToken, useAuthStore } from "@/stores/auth-store";

const RAG_ADMIN_BASE_URL = "/api/learning-intelligence/v1/rag/admin";

const adminRagClient = axios.create({
  baseURL: RAG_ADMIN_BASE_URL,
  timeout: 30_000,
});

adminRagClient.interceptors.request.use((config) => {
  const token = getAccessToken();
  const user = useAuthStore.getState().user;
  const rolesHeader = user?.roles?.filter(Boolean).join(",") ?? "";

  if (token) {
    if (config.headers && typeof config.headers.set === "function") {
      config.headers.set("Authorization", `Bearer ${token}`);
    } else {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }

  if (user?.id) {
    if (config.headers && typeof config.headers.set === "function") {
      config.headers.set("X-User-Id", user.id);
    } else {
      config.headers["X-User-Id"] = user.id;
    }
  }

  if (rolesHeader) {
    if (config.headers && typeof config.headers.set === "function") {
      config.headers.set("X-User-Roles", rolesHeader);
    } else {
      config.headers["X-User-Roles"] = rolesHeader;
    }
  }

  return config;
});

export interface AdminUserRagUsage {
  userId: string;
  usageDate: string;
  queryCount: number;
  baseDailyLimit: number;
  bonusQueries: number;
  effectiveDailyLimit: number;
  remainingQueries: number;
  totalTokensConsumed: number;
  bonusNote?: string | null;
  lastRequestedAt?: string | null;
  aiLocked?: boolean;
  aiLockPermanent?: boolean;
  aiLockExpiresAt?: string | null;
  aiLockReason?: string | null;
}

export interface LockUserAiRequest {
  durationDays?: number;
  permanent: boolean;
  reason?: string;
}

export interface LockUserAiResponse {
  userId: string;
  aiLocked: boolean;
  aiLockPermanent: boolean;
  aiLockExpiresAt?: string | null;
  aiLockReason?: string | null;
}

export type KnowledgeValidityStatus = "VALID" | "EXPIRED" | "AMENDED";

export interface LegalDocumentSummary {
  documentNumber: string;
  documentTitle: string;
  totalChunks: number;
  validChunks: number;
  expiredChunks: number;
  amendedChunks: number;
  embeddedChunks: number;
}

export interface AdminKnowledgeChunk {
  id: string;
  documentTitle: string;
  documentNumber: string;
  chapter?: string | null;
  article?: string | null;
  clause?: string | null;
  point?: string | null;
  content: string;
  validityStatus: KnowledgeValidityStatus;
  hasGeminiEmbedding: boolean;
  embeddingError?: string | null;
  createdAt?: string | null;
}

export interface BackfillEmbeddingResult {
  processed: number;
  succeeded: number;
  failed: number;
  remainingMissing: number;
  lastError?: string | null;
}

export interface AdminKnowledgeChunkPage {
  page: number;
  size: number;
  totalElements: number;
  items: AdminKnowledgeChunk[];
}

export interface CreateKnowledgeChunkRequest {
  documentTitle: string;
  documentNumber: string;
  chapter?: string;
  article?: string;
  clause?: string;
  point?: string;
  content: string;
  validityStatus: KnowledgeValidityStatus;
}

export interface EvalCaseOutcome {
  id: string;
  category: string;
  question: string;
  passed: boolean;
  expectedOutOfScope: boolean;
  blockedByGuardrail: boolean;
  retrievalHit: boolean;
  reciprocalRank: number;
  citationValid?: boolean | null;
  fallback?: boolean | null;
  provider?: string | null;
  modelUsed?: string | null;
  latencyMs: number;
  retrievedCitations: string[];
  note: string;
}

export interface EvalRunSummary {
  id: string;
  mode: "RETRIEVAL_ONLY" | "FULL_E2E";
  totalCases: number;
  passedCases: number;
  hitRateAtK: number;
  meanReciprocalRank: number;
  guardrailAccuracy: number;
  citationValidRate?: number | null;
  fallbackRate?: number | null;
  avgLatencyMs: number;
  createdAt: string;
  cases: EvalCaseOutcome[];
}

export interface AdminDailyUsageResponse {
  date: string;
  baseDailyLimit: number;
  baseDailyTokenLimit: number;
  items: AdminUserRagUsage[];
}

export interface GrantBonusQueriesRequest {
  date: string;
  addQueries: number;
  reason?: string;
}

function extractAdminRagError(error: unknown, fallback: string): Error {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<{ message?: string; detail?: string; error?: string }>;
    const status = axiosError.response?.status;
    if (status === 403) {
      return new Error("Bạn không có quyền quản trị viên để thực hiện thao tác này.");
    }
    const serverMessage =
      axiosError.response?.data?.message ||
      axiosError.response?.data?.detail ||
      axiosError.response?.data?.error;
    return new Error(serverMessage || fallback);
  }
  if (error instanceof Error) {
    return error;
  }
  return new Error(fallback);
}

export async function fetchAdminDailyAiUsage(date: string): Promise<AdminDailyUsageResponse> {
  try {
    const res = await adminRagClient.get<AdminDailyUsageResponse>("/users-usage", {
      params: { date },
    });
    return {
      date: res.data?.date ?? date,
      baseDailyLimit: res.data?.baseDailyLimit ?? 30,
      baseDailyTokenLimit: res.data?.baseDailyTokenLimit ?? 35000,
      items: Array.isArray(res.data?.items) ? res.data.items : [],
    };
  } catch (error) {
    throw extractAdminRagError(
      error,
      "Không thể tải dữ liệu lượt hỏi AI của người dùng. Vui lòng thử lại."
    );
  }
}

export async function grantAdminBonusQueries(
  userId: string,
  payload: GrantBonusQueriesRequest
): Promise<AdminUserRagUsage> {
  try {
    const res = await adminRagClient.post<AdminUserRagUsage>(
      `/users-usage/${userId}/grant-bonus`,
      {
        date: payload.date,
        addQueries: payload.addQueries,
        reason: payload.reason?.trim() ? payload.reason.trim() : undefined,
      }
    );
    return res.data;
  } catch (error) {
    throw extractAdminRagError(
      error,
      "Không thể gia hạn thêm lượt hỏi AI cho người dùng này. Vui lòng thử lại."
    );
  }
}

export async function lockAdminUserAi(
  userId: string,
  payload: LockUserAiRequest
): Promise<LockUserAiResponse> {
  try {
    const res = await adminRagClient.post<LockUserAiResponse>(`/users-usage/${userId}/lock`, {
      durationDays: payload.permanent ? undefined : payload.durationDays,
      permanent: payload.permanent,
      reason: payload.reason?.trim() ? payload.reason.trim() : undefined,
    });
    return res.data;
  } catch (error) {
    throw extractAdminRagError(error, "Không thể khóa quyền sử dụng AI của người dùng này.");
  }
}

export async function unlockAdminUserAi(userId: string): Promise<LockUserAiResponse> {
  try {
    const res = await adminRagClient.post<LockUserAiResponse>(`/users-usage/${userId}/unlock`);
    return res.data;
  } catch (error) {
    throw extractAdminRagError(error, "Không thể mở khóa quyền sử dụng AI cho người dùng này.");
  }
}

export async function fetchAdminKnowledgeDocuments(): Promise<LegalDocumentSummary[]> {
  try {
    const res = await adminRagClient.get<LegalDocumentSummary[]>("/knowledge/documents");
    return Array.isArray(res.data) ? res.data : [];
  } catch (error) {
    throw extractAdminRagError(error, "Không thể tải thống kê văn bản tri thức RAG.");
  }
}

export async function searchAdminKnowledgeChunks(params: {
  documentNumber?: string;
  validityStatus?: string;
  q?: string;
  missingEmbedding?: boolean;
  page?: number;
  size?: number;
}): Promise<AdminKnowledgeChunkPage> {
  try {
    const res = await adminRagClient.get<AdminKnowledgeChunkPage>("/knowledge/chunks", { params });
    return {
      page: res.data?.page ?? 0,
      size: res.data?.size ?? 20,
      totalElements: res.data?.totalElements ?? 0,
      items: Array.isArray(res.data?.items) ? res.data.items : [],
    };
  } catch (error) {
    throw extractAdminRagError(error, "Không thể tải danh sách đoạn tri thức pháp luật.");
  }
}

export async function createAdminKnowledgeChunk(
  payload: CreateKnowledgeChunkRequest
): Promise<AdminKnowledgeChunk> {
  try {
    const res = await adminRagClient.post<AdminKnowledgeChunk>("/knowledge/chunks", payload);
    return res.data;
  } catch (error) {
    throw extractAdminRagError(error, "Không thể thêm đoạn tri thức pháp luật mới.");
  }
}

export async function reembedAdminKnowledgeChunk(chunkId: string): Promise<AdminKnowledgeChunk> {
  try {
    const res = await adminRagClient.post<AdminKnowledgeChunk>(`/knowledge/chunks/${chunkId}/embed`);
    return res.data;
  } catch (error) {
    throw extractAdminRagError(error, "Không thể tạo lại vector 1024 chiều cho đoạn tri thức.");
  }
}

export async function backfillAdminKnowledgeEmbeddings(params?: {
  documentNumber?: string;
  onlyValid?: boolean;
  limit?: number;
}): Promise<BackfillEmbeddingResult> {
  try {
    const res = await adminRagClient.post<BackfillEmbeddingResult>("/knowledge/chunks/backfill-embeddings", null, {
      params,
      timeout: 120_000,
    });
    return res.data;
  } catch (error) {
    throw extractAdminRagError(error, "Không thể tạo bù vector cho các đoạn tri thức còn thiếu.");
  }
}

export async function deleteAdminKnowledgeChunk(chunkId: string): Promise<void> {
  try {
    await adminRagClient.delete(`/knowledge/chunks/${chunkId}`);
  } catch (error) {
    throw extractAdminRagError(error, "Không thể xóa đoạn tri thức.");
  }
}

export async function updateAdminChunkStatus(
  chunkId: string,
  validityStatus: KnowledgeValidityStatus
): Promise<AdminKnowledgeChunk> {
  try {
    const res = await adminRagClient.patch<AdminKnowledgeChunk>(`/knowledge/chunks/${chunkId}/status`, {
      validityStatus,
    });
    return res.data;
  } catch (error) {
    throw extractAdminRagError(error, "Không thể cập nhật trạng thái hiệu lực đoạn tri thức.");
  }
}

export async function updateAdminDocumentStatus(
  documentNumber: string,
  validityStatus: KnowledgeValidityStatus
): Promise<{ documentNumber: string; validityStatus: KnowledgeValidityStatus; updatedCount: number }> {
  try {
    const res = await adminRagClient.patch("/knowledge/documents/status", { validityStatus }, {
      params: { documentNumber },
    });
    return res.data;
  } catch (error) {
    throw extractAdminRagError(error, "Không thể cập nhật trạng thái hiệu lực văn bản.");
  }
}

export async function runAdminRagEvaluation(
  mode: "RETRIEVAL_ONLY" | "FULL_E2E",
  maxCases?: number
): Promise<EvalRunSummary> {
  try {
    const res = await adminRagClient.post<EvalRunSummary>("/evaluation/run", null, {
      params: { mode, ...(maxCases ? { maxCases } : {}) },
      timeout: 120_000,
    });
    return res.data;
  } catch (error) {
    throw extractAdminRagError(error, "Không thể chạy bộ đánh giá tự động RAG.");
  }
}

export async function fetchAdminRagEvaluations(): Promise<EvalRunSummary[]> {
  try {
    const res = await adminRagClient.get<EvalRunSummary[]>("/evaluation/runs");
    return Array.isArray(res.data) ? res.data : [];
  } catch (error) {
    throw extractAdminRagError(error, "Không thể tải lịch sử đánh giá RAG.");
  }
}
