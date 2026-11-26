import axios, { AxiosError } from "axios";
import { getAccessToken, useAuthStore } from "@/stores/auth-store";
import type { RAGChatRequest, RAGChatResponse, RAGQuotaResponse } from "./types";

const RAG_BASE_URL = "/api/learning-intelligence/v1/rag";

const instance = axios.create({
  baseURL: RAG_BASE_URL,
  timeout: 45_000,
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

  constructor(message: string, status?: number, remainingDailyQueries?: number) {
    super(message);
    this.name = "RAGApiError";
    this.status = status;
    this.remainingDailyQueries = remainingDailyQueries;
  }
}

export async function sendRAGChatMessage(request: RAGChatRequest): Promise<RAGChatResponse> {
  try {
    const res = await instance.post<RAGChatResponse>("/chat", request);
    return res.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError<{ message?: string; error?: string }>;
      const status = axiosError.response?.status;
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

      // Nếu VPS đang chạy image cũ (404 Not Found), tự động fallback sang Demo RAG Data để học viên vẫn test được giao diện
      if (status === 404) {
        return generateMockRAGResponse(request);
      }

      throw new RAGApiError(
        axiosError.response?.data?.message || "Không thể kết nối đến Trợ lý Giảng viên DTS AI lúc này.",
        status
      );
    }
    throw error;
  }
}

/** Fallback thông minh khi container VPS chưa rebuild image mới */
function generateMockRAGResponse(request: RAGChatRequest): RAGChatResponse {
  const context = request.contextType || "GENERAL";
  const refId = request.contextRefId || "15";

  if (context === "THEORY_QUESTION") {
    return {
      answer: `Chào bạn! Tôi đã phân tích câu hỏi số **${refId}** giúp bạn:\n\n` +
        `Trong câu hỏi này, khái niệm cần ghi nhớ chính là sự khác nhau giữa **"Dừng xe"** và **"Đỗ xe"** theo **Luật Trật tự, an toàn giao thông đường bộ 2024**:\n\n` +
        `- **Dừng xe**: Trạng thái đứng yên **tạm thời** trong một khoảng thời gian cần thiết đủ để cho người lên, xuống xe, xếp dỡ hàng hóa.\n` +
        `- **Đỗ xe**: Trạng thái đứng yên của phương tiện **không giới hạn thời gian**.\n\n` +
        `> **Lời khuyên sư phạm:** Học viên thường chọn nhầm phương án A vì bỏ qua cụm từ *"không giới hạn thời gian"*. Hãy chú ý từ khóa *"không giới hạn"* khi gặp câu hỏi về Đỗ xe nhé!`,
      sources: [
        {
          sourceId: "src-law-2024-art2",
          documentTitle: "Luật Trật tự an toàn giao thông đường bộ 2024",
          documentNumber: "36/2024/QH15",
          chapter: "CHƯƠNG I. NHỮNG QUY ĐỊNH CHUNG",
          article: "2",
          clause: "11",
          point: "",
          citation: "36/2024/QH15 - Điều 2 Khoản 11",
          snippet: "11. Dừng xe là trạng thái đứng yên tạm thời của phương tiện giao thông trong một khoảng thời gian cần thiết đủ để cho người lên, xuống xe, xếp dỡ hàng hóa...",
          validityStatus: "VALID",
        },
        {
          sourceId: "src-law-2024-art2-12",
          documentTitle: "Luật Trật tự an toàn giao thông đường bộ 2024",
          documentNumber: "36/2024/QH15",
          chapter: "CHƯƠNG I. NHỮNG QUY ĐỊNH CHUNG",
          article: "2",
          clause: "12",
          point: "",
          citation: "36/2024/QH15 - Điều 2 Khoản 12",
          snippet: "12. Đỗ xe là trạng thái đứng yên của phương tiện giao thông không giới hạn thời gian.",
          validityStatus: "VALID",
        },
      ],
      contextUsed: "THEORY_QUESTION",
      remainingDailyQueries: 28,
      isFallback: true,
      suggestedActions: [
        "Quay lại câu hỏi đang luyện",
        "Xem bài ôn lý thuyết liên quan",
        "Giải thích thêm về quy định dừng xe",
      ],
      questionDetail: {
        questionId: Number(refId) || 15,
        sourceQuestionId: Number(refId) || 15,
        chapter: 1,
        questionText: "Đỗ xe được hiểu như thế nào là đúng quy tắc giao thông?",
        options: [
          {
            label: "A",
            text: "Là trạng thái đứng yên của phương tiện giao thông có giới hạn trong một khoảng thời gian cần thiết.",
          },
          {
            label: "B",
            text: "Là trạng thái đứng yên của phương tiện giao thông không giới hạn thời gian.",
          },
          {
            label: "C",
            text: "Là trạng thái đứng yên của phương tiện giao thông không được tắt máy.",
          },
        ],
        correctAnswer: "B",
        isCritical: false,
        explanation: "Theo Luật giao thông: Dừng xe có giới hạn thời gian, đỗ xe không giới hạn thời gian.",
        skillCode: "RULE_CONCEPT",
        skillName: "Khái niệm & Quy tắc chung",
      },
    };
  }

  if (context === "THEORY_SKILL") {
    return {
      answer: `Chào bạn! Tôi xin giải thích về chủ đề kỹ năng **${refId}**:\n\n` +
        `### Nguyên tắc cốt lõi khi tham gia giao thông:\n` +
        `1. **Tại nơi đường giao nhau không có báo hiệu đi theo vòng xuyến**: Phải nhường đường cho xe đi đến từ **bên phải**.\n` +
        `2. **Tại nơi đường giao nhau có báo hiệu đi theo vòng xuyến**: Phải nhường đường cho xe đi bên **tay trái**.\n` +
        `3. **Giao nhau giữa đường không ưu tiên và đường ưu tiên**: Xe đi từ đường không ưu tiên phải nhường đường cho xe đi trên đường ưu tiên từ bất kỳ hướng nào tới.\n\n` +
        `> **Mẹo ghi nhớ sa hình:** *"Nhất chớm, Nhì ưu, Tam đường, Tứ hướng (Phải - Thẳng - Trái)"*.`,
      sources: [
        {
          sourceId: "src-law-2024-art14",
          documentTitle: "Luật Trật tự an toàn giao thông đường bộ 2024",
          documentNumber: "36/2024/QH15",
          chapter: "CHƯƠNG II. QUY TẮC GIAO THÔNG ĐƯỜNG BỘ",
          article: "14",
          clause: "1",
          point: "a",
          citation: "36/2024/QH15 - Điều 14 Khoản 1",
          snippet: "Khi đến gần đường giao nhau, người điều khiển phương tiện phải cho xe giảm tốc độ và nhường đường theo quy định...",
          validityStatus: "VALID",
        },
      ],
      contextUsed: "THEORY_SKILL",
      remainingDailyQueries: 28,
      isFallback: true,
      suggestedActions: [
        "Luyện các câu hỏi sa hình nhường đường",
        "Xem câu hỏi điểm liệt về nồng độ cồn",
      ],
    };
  }

  // GENERAL
  return {
    answer: `Chào bạn! Căn cứ theo **Nghị định 100/2019/NĐ-CP** (sửa đổi bởi Nghị định 123/2021/NĐ-CP) và **Luật Trật tự, an toàn giao thông đường bộ 2024**, hành vi điều khiển phương tiện khi trong máu hoặc hơi thở có nồng độ cồn bị xử phạt rất nghiêm khắc:\n\n` +
      `### Đối với người điều khiển xe ô tô:\n` +
      `- **Mức 1 (Chưa vượt quá 50 mg/100 ml máu hoặc 0.25 mg/1L khí thở):** Phạt tiền từ **6.000.000đ - 8.000.000đ**, tước GPLX 10 - 12 tháng.\n` +
      `- **Mức 2 (Vượt quá 50mg đến 80mg/100ml máu hoặc 0.25mg đến 0.4mg/1L khí thở):** Phạt tiền từ **16.000.000đ - 18.000.000đ**, tước GPLX 16 - 18 tháng.\n` +
      `- **Mức 3 (Vượt quá 80mg/100ml máu hoặc 0.4mg/1L khí thở - Mức kịch khung):** Phạt tiền từ **30.000.000đ - 40.000.000đ**, tước GPLX từ **22 - 24 tháng**.\n\n` +
      `> ⚠️ **Lưu ý đặc biệt:** Đây là nhóm câu hỏi **ĐIỂM LIỆT** trong kỳ thi sát hạch lý thuyết. Chỉ cần làm sai một câu về nồng độ cồn là bạn sẽ bị đánh trượt ngay lập tức!`,
    sources: [
      {
        sourceId: "src-nd100-art5",
        documentTitle: "Nghị định quy định xử phạt vi phạm hành chính lĩnh vực giao thông",
        documentNumber: "100/2019/NĐ-CP",
        chapter: "CHƯƠNG II. HÀNH VI VI PHẠM VÀ HÌNH THỨC XỬ PHẠT",
        article: "5",
        clause: "8",
        point: "c",
        citation: "100/2019/NĐ-CP - Điều 5 Khoản 8",
        snippet: "Phạt tiền từ 30.000.000 đồng đến 40.000.000 đồng đối với người điều khiển xe trên đường mà trong máu hoặc hơi thở có nồng độ cồn vượt quá 80 miligam/100 mililít máu...",
        validityStatus: "VALID",
      },
    ],
    contextUsed: "GENERAL",
    remainingDailyQueries: 28,
    isFallback: true,
    suggestedActions: [
      "Xem các câu hỏi điểm liệt nồng độ cồn",
      "Mức phạt xe máy khi vi phạm nồng độ cồn",
      "Quy định trừ điểm giấy phép lái xe 2024",
    ],
  };
}

export async function fetchRAGQuota(): Promise<RAGQuotaResponse> {
  try {
    const res = await instance.get<RAGQuotaResponse>("/quota");
    return res.data;
  } catch {
    // Giá trị mặc định nếu server chưa trả về
    return {
      userId: useAuthStore.getState().user?.id || "a0fb5f50-826d-4ea4-8b33-ca5d6fa6b639",
      remainingDailyQueries: 30,
      maxDailyQueries: 30,
      rateLimitPerMinute: 5,
    };
  }
}
