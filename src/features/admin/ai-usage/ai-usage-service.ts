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
