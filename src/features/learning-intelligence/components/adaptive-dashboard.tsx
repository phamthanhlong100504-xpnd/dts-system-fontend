"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  useLearnerProfile,
  useWeakestSimulationPlaylist,
  useDueReviews,
  useAdaptiveRecommendations,
} from "../use-learning-intelligence";
import { SkillRadarChart } from "./skill-radar-chart";
import { SkillBreakdownList } from "./skill-breakdown-list";
import { WeakestSimulationPlaylist } from "./weakest-simulation-playlist";
import { DueReviewsBanner } from "./due-reviews-banner";
import { AdaptiveRecommendationCard } from "./adaptive-recommendation-card";
import { useLicenseStore } from "@/stores/license-store";
import { SKILL_METADATA_MAP, type LearnerSkillProfile } from "../types";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  Clock,
  Gauge,
  GraduationCap,
  HelpCircle,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export function AdaptiveDashboard() {
  const selectedLicense = useLicenseStore((state) => state.selectedLicense) || "B2";
  const [selectedSkill, setSelectedSkill] = useState<LearnerSkillProfile | null>(null);

  // Queries
  const profileQuery = useLearnerProfile(selectedLicense);
  const simPlaylistQuery = useWeakestSimulationPlaylist(selectedLicense, 10);
  const dueReviewsQuery = useDueReviews(selectedLicense);
  const recommendationsQuery = useAdaptiveRecommendations(selectedLicense, 5);

  const skills = profileQuery.data?.skills || [];
  const weakestScenarios = simPlaylistQuery.data?.items || [];
  const dueReviews = dueReviewsQuery.data?.dueSkills || [];
  const dueCount = dueReviewsQuery.data?.dueCount || 0;
  const recommendations = recommendationsQuery.data?.items || [];

  // Tính các chỉ số tổng quan
  const masteredCount = skills.filter((s) => s.proficiencyStatus === "MASTERED").length;
  const needsPracticeCount = skills.filter((s) => s.proficiencyStatus === "NEEDS_PRACTICE").length;
  const avgMastery = skills.length
    ? Math.round(
        (skills.reduce((acc, cur) => acc + (cur.masteryScore ?? 0.5), 0) / skills.length) * 100
      )
    : 50;

  // Kỹ năng đang xem chi tiết bên cạnh biểu đồ (mặc định chọn kỹ năng đã có dữ liệu hoặc kỹ năng đầu tiên)
  const inspectedSkill =
    selectedSkill ||
    skills.find((s) => s.proficiencyStatus === "NEEDS_PRACTICE") ||
    skills.find((s) => s.totalAttemptsCount > 0) ||
    skills[0] ||
    null;
  const inspectedMeta = inspectedSkill ? SKILL_METADATA_MAP[inspectedSkill.skillCode] : undefined;
  const inspectedScore = inspectedSkill ? Math.round((inspectedSkill.masteryScore ?? 0.5) * 100) : 0;
  const inspectedConfidence = inspectedSkill ? Math.round((inspectedSkill.confidenceScore ?? 0) * 100) : 0;

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* 1. Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-r from-blue-700 via-indigo-700 to-purple-800 p-7 sm:p-9 text-white shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="relative z-10 max-w-3xl space-y-3">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/15 backdrop-blur-md text-sm font-semibold text-blue-100 border border-white/20">
            <Sparkles className="size-4 text-yellow-300" />
            Trợ lý Trí tuệ Nhân tạo DTS AI Tutor
          </div>
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight">
            Hồ sơ Năng lực & Đề xuất Ôn tập Thích ứng (GPLX {selectedLicense})
          </h1>
          <p className="text-blue-100 text-base sm:text-lg leading-relaxed">
            Hệ thống phân tích lịch sử trả lời theo thuật toán <strong>Bayesian Knowledge Tracing</strong> và{" "}
            <strong>Đường cong lãng quên Spaced Repetition</strong> để cá nhân hóa 100% lộ trình luyện thi của bạn.
          </p>
        </div>

        {/* Nút hành động */}
        <div className="flex flex-wrap items-center gap-3 mt-2 lg:mt-0 shrink-0">
          <Link href="/ai-assistant">
            <Button
              variant="outline"
              size="default"
              className="bg-white/15 hover:bg-white/25 text-white border-white/25 text-sm sm:text-base font-semibold h-11 px-5 backdrop-blur-md"
            >
              <Bot className="size-4 mr-2 text-blue-200" />
              Hỏi Giảng viên AI
            </Button>
          </Link>

          <Button
            variant="outline"
            size="default"
            onClick={() => {
              profileQuery.refetch();
              simPlaylistQuery.refetch();
              dueReviewsQuery.refetch();
              recommendationsQuery.refetch();
            }}
            disabled={profileQuery.isFetching}
            className="bg-white/15 hover:bg-white/25 text-white border-white/25 text-sm sm:text-base font-semibold h-11 px-5 backdrop-blur-md"
          >
            <RefreshCw className={`size-4 mr-2 ${profileQuery.isFetching ? "animate-spin" : ""}`} />
            Làm mới
          </Button>
        </div>
      </div>

      {/* 2. Spaced Repetition Due Banner */}
      <DueReviewsBanner dueSkills={dueReviews} dueCount={dueCount} />

      {/* 3. Thẻ thống kê nhanh */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm sm:text-base font-semibold text-slate-600">Độ thành thạo trung bình</span>
            <div className="size-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Gauge className="size-6" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl lg:text-[42px] leading-none font-black text-slate-900">{avgMastery}%</span>
            <span className="text-sm sm:text-base font-medium text-slate-400">/ 100%</span>
          </div>
          <div className="mt-2.5 text-sm font-medium text-slate-500">Tổng hợp từ {skills.length || 21} kỹ năng chuẩn</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm sm:text-base font-semibold text-slate-600">Kỹ năng đã vững vàng</span>
            <div className="size-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <CheckCircle2 className="size-6" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl lg:text-[42px] leading-none font-black text-emerald-600">{masteredCount}</span>
            <span className="text-sm sm:text-base font-medium text-slate-400">/ {skills.length || 21}</span>
          </div>
          <div className="mt-2.5 text-sm font-medium text-emerald-600">Đạt ngưỡng Mastered (&ge; 85%)</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm sm:text-base font-semibold text-slate-600">Kỹ năng cần bổ túc</span>
            <div className="size-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <ShieldAlert className="size-6" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl lg:text-[42px] leading-none font-black text-rose-600">{needsPracticeCount}</span>
            <span className="text-sm sm:text-base font-medium text-slate-400">kỹ năng</span>
          </div>
          <div className="mt-2.5 text-sm font-medium text-rose-600">Cần ưu tiên ôn lại câu sai</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm sm:text-base font-semibold text-slate-600">Tình huống mô phỏng yếu</span>
            <div className="size-11 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
              <GraduationCap className="size-6" />
            </div>
          </div>
          <div className="mt-4 flex items-baseline gap-2">
            <span className="text-3xl sm:text-4xl lg:text-[42px] leading-none font-black text-purple-600">{weakestScenarios.length}</span>
            <span className="text-sm sm:text-base font-medium text-slate-400">tình huống</span>
          </div>
          <div className="mt-2.5 text-sm font-medium text-purple-600">Thường xuyên bị điểm 0-1</div>
        </div>
      </div>

      {/* 4. Biểu đồ Năng lực Toàn diện + Chi tiết Kỹ năng đang chọn (Full width để trình chiếu rõ nét) */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100 mb-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              Biểu đồ Năng lực Toàn diện ({skills.length || 21} Kỹ năng)
            </h2>
            <p className="text-sm sm:text-base text-slate-500 mt-1">
              Bấm vào từng điểm trên biểu đồ để phóng to thông số phân tích năng lực Bayesian
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-center">
          <div className="xl:col-span-8">
            <SkillRadarChart
              skills={skills}
              onSelectSkill={(s) => setSelectedSkill(s)}
              selectedSkillCode={inspectedSkill?.skillCode}
            />
          </div>

          <div className="xl:col-span-4">
            {inspectedSkill ? (
              <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-blue-600">
                      Kỹ năng đang chọn
                    </span>
                    <h3 className="text-xl font-bold text-slate-900 mt-1">
                      {inspectedMeta?.name || inspectedSkill.skillCode}
                    </h3>
                  </div>

                  {inspectedSkill.proficiencyStatus === "MASTERED" ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold bg-emerald-100 text-emerald-800 shrink-0">
                      <CheckCircle2 className="size-4" /> Thành thạo
                    </span>
                  ) : inspectedSkill.proficiencyStatus === "NEEDS_PRACTICE" ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold bg-rose-100 text-rose-800 shrink-0">
                      <AlertTriangle className="size-4" /> Cần ôn luyện
                    </span>
                  ) : inspectedSkill.proficiencyStatus === "DEVELOPING" ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold bg-amber-100 text-amber-800 shrink-0">
                      <TrendingUp className="size-4" /> Đang tiến bộ
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold bg-slate-200 text-slate-700 shrink-0">
                      <HelpCircle className="size-4" /> Chưa đủ dữ liệu
                    </span>
                  )}
                </div>

                <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                  {inspectedMeta?.description || inspectedSkill.explanationReason || "Đánh giá năng lực theo lịch sử làm bài."}
                </p>

                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-sm font-semibold text-slate-600">Độ thành thạo (Mastery)</span>
                    <span className="text-3xl font-black text-blue-600">{inspectedScore}%</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-3.5 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all duration-300"
                      style={{ width: `${inspectedScore}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-white rounded-xl border border-slate-200 p-3.5 text-center">
                    <div className="flex items-center justify-center text-slate-400 mb-1">
                      <BookOpen className="size-4" />
                    </div>
                    <div className="text-xl font-bold text-slate-900">
                      {inspectedSkill.correctAttemptsCount}/{inspectedSkill.totalAttemptsCount}
                    </div>
                    <div className="text-xs font-medium text-slate-500 mt-0.5">Đúng / Tổng</div>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-200 p-3.5 text-center">
                    <div className="flex items-center justify-center text-slate-400 mb-1">
                      <Award className="size-4" />
                    </div>
                    <div className="text-xl font-bold text-slate-900">{inspectedConfidence}%</div>
                    <div className="text-xs font-medium text-slate-500 mt-0.5">Độ tin cậy</div>
                  </div>
                  <div className="bg-white rounded-xl border border-slate-200 p-3.5 text-center">
                    <div className="flex items-center justify-center text-slate-400 mb-1">
                      <Clock className="size-4" />
                    </div>
                    <div className="text-xl font-bold text-slate-900">{inspectedSkill.reviewIntervalDays}d</div>
                    <div className="text-xs font-medium text-slate-500 mt-0.5">Chu kỳ ôn</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-base text-slate-500">
                Chưa có dữ liệu kỹ năng để hiển thị.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 5. Hai cột bằng nhau rộng rãi: Top Tình huống Mô phỏng & Gợi ý Câu hỏi Bayes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
        <WeakestSimulationPlaylist
          items={weakestScenarios}
          isLoading={simPlaylistQuery.isFetching}
          onRefresh={() => simPlaylistQuery.refetch()}
        />

        <AdaptiveRecommendationCard
          items={recommendations}
          licenseClass={selectedLicense}
        />
      </div>

      {/* 6. Danh sách Chi tiết tất cả Kỹ năng */}
      <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs">
        <div className="pb-5 border-b border-slate-100 mb-6">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
            Chi tiết Mức độ Thành thạo từng Kỹ năng ({skills.length || 21})
          </h2>
          <p className="text-sm sm:text-base text-slate-500 mt-1">
            Lọc theo trạng thái thành thạo hoặc chọn một kỹ năng để làm nổi bật trên biểu đồ Radar
          </p>
        </div>

        <SkillBreakdownList
          skills={skills}
          onSelectSkill={(s) => setSelectedSkill(s)}
          selectedSkillCode={inspectedSkill?.skillCode}
        />
      </div>
    </div>
  );
}
