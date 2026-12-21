export type ProficiencyStatus =
  | "MASTERED"
  | "RELATIVELY_STABLE"
  | "DEVELOPING"
  | "IMPROVING"
  | "NEEDS_PRACTICE"
  | "NEEDS_REINFORCEMENT"
  | "INSUFFICIENT_DATA";

export function isMasteredStatus(status?: string | null): boolean {
  return status === "MASTERED" || status === "RELATIVELY_STABLE";
}

export function isImprovingStatus(status?: string | null): boolean {
  return status === "DEVELOPING" || status === "IMPROVING";
}

export function isNeedsPracticeStatus(status?: string | null): boolean {
  return status === "NEEDS_PRACTICE" || status === "NEEDS_REINFORCEMENT";
}

export interface LearnerSkillProfile {
  id?: string | null;
  userId: string;
  licenseClass: string;
  bankVersion: string;
  taxonomyVersion: string;
  skillCode: string;
  masteryScore: number;
  distinctQuestionsCount: number;
  distinctSessionsCount: number;
  totalAttemptsCount: number;
  correctAttemptsCount: number;
  proficiencyStatus: ProficiencyStatus;
  confidenceScore: number;
  reviewIntervalDays: number;
  consecutiveCorrectReviews: number;
  lastPracticedAt?: string | null;
  nextReviewAt?: string | null;
  algorithmVersion: string;
  explanationReason?: string | null;
  updatedAt?: string | null;
}

export interface LearnerProfileResponse {
  userId: string;
  licenseClass: string;
  overallStatus: "ACTIVE" | "INSUFFICIENT_DATA";
  skills: LearnerSkillProfile[];
}

export interface RecommendedScenarioItem {
  scenarioId?: string | null;
  scenarioNumber: number;
  chapterId?: number | null;
  title: string;
  skillCode: string;
  priorityScore: number;
  reason: string;
}

export interface SimulationPlaylistResponse {
  userId: string;
  licenseClass: string;
  bankVersion: string;
  playlistSize: number;
  items: RecommendedScenarioItem[];
}

export interface RecommendedQuestionItem {
  practiceQuestionId: number;
  sourceQuestionId?: number | null;
  contentBuilderQuestionId: string;
  skillCode: string;
  priorityScore: number;
  reason: string;
}

export interface RecommendationsResponse {
  licenseClass: string;
  items: RecommendedQuestionItem[];
}

export interface DueReviewsResponse {
  dueCount: number;
  dueSkills: LearnerSkillProfile[];
}

export interface StudyPlanItem {
  planId: string;
  status: string;
  totalQuestions: number;
  estimatedMinutes: number;
  focusSkills: string[];
  reason: string;
  questions: RecommendedQuestionItem[];
}

export interface StartPlanSessionResponse {
  practiceSessionId: string;
  status: string;
  reusedExistingSession: boolean;
  questionSnapshot: RecommendedQuestionItem[];
}

/** Từ điển mô tả tiếng Việt cho 14 kỹ năng chuẩn */
export interface SkillMetadata {
  code: string;
  name: string;
  category: "theory" | "simulation" | "critical";
  description: string;
  iconName: string;
}

export const SKILL_METADATA_MAP: Record<string, SkillMetadata> = {
  // 1. Khái niệm & Thuật ngữ
  RULE_CONCEPT: {
    code: "RULE_CONCEPT",
    name: "Khái niệm & Quy tắc",
    category: "theory",
    description: "Khái niệm làn đường, khổ xe, dải phân cách và quy tắc đi đường cơ bản.",
    iconName: "BookOpen",
  },
  // 2. Tốc độ & Khoảng cách
  RULE_SPEED_DIST: {
    code: "RULE_SPEED_DIST",
    name: "Tốc độ & Khoảng cách",
    category: "theory",
    description: "Quy định tốc độ tối đa theo từng loại xe và cự ly an toàn tối thiểu.",
    iconName: "Gauge",
  },
  // 3. Quy tắc nhường đường
  RULE_RIGHT_OF_WAY: {
    code: "RULE_RIGHT_OF_WAY",
    name: "Quy tắc nhường đường",
    category: "theory",
    description: "Quy tắc nhường đường tại nơi đường giao nhau, vòng xuyến và đường hẹp.",
    iconName: "GitFork",
  },
  // 4. Hành vi bị cấm & Nồng độ cồn (Điểm liệt)
  RULE_PROHIBITED: {
    code: "RULE_PROHIBITED",
    name: "Hành vi cấm & Điểm liệt",
    category: "critical",
    description: "Các hành vi bị nghiêm cấm, nồng độ cồn, ma túy và câu hỏi điểm liệt.",
    iconName: "ShieldAlert",
  },
  // 5. Nghiệp vụ vận tải
  TRANS_OPS: {
    code: "TRANS_OPS",
    name: "Nghiệp vụ vận tải",
    category: "theory",
    description: "Quy định vận tải hành khách, hàng hóa, thời gian lái xe và giấy tờ xe.",
    iconName: "Truck",
  },
  // 6. Đạo đức người lái xe
  ETHICS_DRIVER: {
    code: "ETHICS_DRIVER",
    name: "Đạo đức người lái xe",
    category: "theory",
    description: "Văn hóa giao thông, ứng xử văn minh và trách nhiệm người cầm lái.",
    iconName: "HeartHandshake",
  },
  // 7. Kỹ thuật lái xe
  TECH_DRIVING: {
    code: "TECH_DRIVING",
    name: "Kỹ thuật lái xe",
    category: "theory",
    description: "Kỹ thuật điều khiển xe, lên xuống dốc, phanh gấp và xử lý tình huống.",
    iconName: "Cpu",
  },
  // 8. Cấu tạo & Sửa chữa xe
  VEHICLE_STRUCT: {
    code: "VEHICLE_STRUCT",
    name: "Cấu tạo & Sửa chữa",
    category: "theory",
    description: "Cấu tạo cơ bản của xe, phanh, lái, lốp, động cơ và kiểm tra an toàn.",
    iconName: "Wrench",
  },
  // 9. Biển báo cấm
  SIGN_PROHIBIT: {
    code: "SIGN_PROHIBIT",
    name: "Biển báo cấm",
    category: "theory",
    description: "Nhận diện các biển báo hình tròn viền đỏ biểu thị điều cấm hoặc hạn chế.",
    iconName: "Ban",
  },
  // 10. Biển báo nguy hiểm
  SIGN_WARNING: {
    code: "SIGN_WARNING",
    name: "Biển báo nguy hiểm",
    category: "theory",
    description: "Nhận diện biển tam giác vàng cảnh báo các mối nguy tiềm ẩn phía trước.",
    iconName: "AlertTriangle",
  },
  // 11. Biển hiệu lệnh & Chỉ dẫn
  SIGN_MANDATORY: {
    code: "SIGN_MANDATORY",
    name: "Biển hiệu lệnh & Chỉ dẫn",
    category: "theory",
    description: "Biển báo hiệu lệnh bắt buộc thi hành và biển chỉ dẫn đường đi.",
    iconName: "Compass",
  },
  // 12. Vạch kẻ đường
  SIGN_MARKING: {
    code: "SIGN_MARKING",
    name: "Vạch kẻ đường",
    category: "theory",
    description: "Vạch kẻ phân làn đường, vạch đứt/liền và hiệu lệnh người điều khiển.",
    iconName: "Route",
  },
  // 13. Sa hình: Thứ tự xe ưu tiên
  SIM_INTERSECTION: {
    code: "SIM_INTERSECTION",
    name: "Sa hình: Thứ tự ưu tiên",
    category: "theory",
    description: "Giải sa hình: Xe vào ngã tư trước - Xe ưu tiên - Đường ưu tiên - Bên phải trống.",
    iconName: "ArrowUpRight",
  },
  // 14. Sa hình: Xe vi phạm
  SIM_VIOLATION: {
    code: "SIM_VIOLATION",
    name: "Sa hình: Xe vi phạm",
    category: "theory",
    description: "Xác định xe nào vi phạm quy tắc giao thông, sai làn hoặc vi phạm tín hiệu đèn.",
    iconName: "Navigation",
  },
  // Kỹ năng tình huống mô phỏng video
  SIM_CH1_URBAN: {
    code: "SIM_CH1_URBAN",
    name: "Mô phỏng C1: Đô thị",
    category: "simulation",
    description: "Tình huống giao thông trong khu vực đô thị và khu dân cư đông đúc.",
    iconName: "Building2",
  },
  SIM_CH2_RURAL: {
    code: "SIM_CH2_RURAL",
    name: "Mô phỏng C2: Nông thôn",
    category: "simulation",
    description: "Tình huống giao thông trên đường nông thôn, đường hẹp và tầm nhìn hạn chế.",
    iconName: "Trees",
  },
  SIM_CH3_HIGHWAY: {
    code: "SIM_CH3_HIGHWAY",
    name: "Mô phỏng C3: Cao tốc",
    category: "simulation",
    description: "Tình huống xử lý tốc độ cao, nhập làn và chuyển làn trên đường cao tốc.",
    iconName: "Gauge",
  },
  SIM_CH4_MOUNTAIN: {
    code: "SIM_CH4_MOUNTAIN",
    name: "Mô phỏng C4: Đường núi",
    category: "simulation",
    description: "Tình huống đường đèo dốc, khúc cua khuất tầm nhìn và thời tiết xấu.",
    iconName: "Mountain",
  },
  SIM_CH5_NATIONAL: {
    code: "SIM_CH5_NATIONAL",
    name: "Mô phỏng C5: Quốc lộ",
    category: "simulation",
    description: "Tình huống giao thông hỗn hợp và giao cắt trên tuyến đường quốc lộ.",
    iconName: "Route",
  },
  SIM_CH6_ACCIDENT: {
    code: "SIM_CH6_ACCIDENT",
    name: "Mô phỏng C6: Tai nạn",
    category: "simulation",
    description: "Nhận diện tình huống tai nạn và nguy cơ va chạm bất ngờ cần phanh gấp.",
    iconName: "AlertTriangle",
  },
  SIM_HAZARD_RECOGNITION: {
    code: "SIM_HAZARD_RECOGNITION",
    name: "Mô phỏng: Nhận diện nguy cơ",
    category: "simulation",
    description: "Kỹ năng tổng hợp quan sát và bấm phản xạ đúng thời điểm phát sinh nguy cơ.",
    iconName: "Eye",
  },
  SIM_URBAN: {
    code: "SIM_URBAN",
    name: "Mô phỏng: Nguy cơ đô thị",
    category: "simulation",
    description: "Phản xạ nhận diện nguy cơ giao thông trong khu vực đô thị và khu dân cư.",
    iconName: "Building2",
  },
  SIM_HIGHWAY: {
    code: "SIM_HIGHWAY",
    name: "Mô phỏng: Nguy cơ cao tốc",
    category: "simulation",
    description: "Phản xạ nhận diện nguy cơ trên cao tốc, đường đèo dốc và đường ngoại thành.",
    iconName: "Car",
  },
  SIM_URBAN_HAZARD: {
    code: "SIM_URBAN_HAZARD",
    name: "Mô phỏng: Nguy cơ đô thị",
    category: "simulation",
    description: "Phản xạ nhận diện nguy cơ giao thông trong khu vực đô thị và khu dân cư.",
    iconName: "Building2",
  },
  SIM_HIGHWAY_HAZARD: {
    code: "SIM_HIGHWAY_HAZARD",
    name: "Mô phỏng: Nguy cơ cao tốc",
    category: "simulation",
    description: "Phản xạ nhận diện nguy cơ trên cao tốc, đường đèo dốc và đường ngoại thành.",
    iconName: "Car",
  },
};
