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
import type { LearnerSkillProfile } from "../types";
import {
  Award,
  BookOpen,
  Bot,
  Brain,
  CheckCircle2,
  ChevronRight,
  Flame,
  Gauge,
  GraduationCap,
  RefreshCw,
  ShieldAlert,
  Sparkles,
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

  return (
    <div className="w-full max-w-[1480px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* 1. Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-r from-blue-700 via-indigo-700 to-purple-800 p-6 sm:p-8 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-xs font-semibold text-blue-100 border border-white/20">
            <Sparkles className="size-3.5 text-yellow-300" />
            Trợ lý Trí tuệ Nhân tạo DTS AI Tutor
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Hồ sơ Năng lực & Đề xuất Ôn tập Thích ứng (GPLX {selectedLicense})
          </h1>
          <p className="text-blue-100 text-sm sm:text-base leading-relaxed">
            Hệ thống phân tích lịch sử trả lời theo thuật toán <strong>Bayesian Knowledge Tracing</strong> và{" "}
            <strong>Đường cong lãng quên Spaced Repetition</strong> để cá nhân hóa 100% lộ trình luyện thi của bạn.
          </p>
        </div>

        {/* Nút hành động */}
        <div className="flex items-center gap-2 mt-2 sm:mt-0">
          <Link href="/ai-assistant">
            <Button
              variant="outline"
              size="sm"
              className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs backdrop-blur-md"
            >
              <Bot className="size-3.5 mr-1.5 text-blue-200" />
              Hỏi Giảng viên AI
            </Button>
          </Link>

          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              profileQuery.refetch();
              simPlaylistQuery.refetch();
              dueReviewsQuery.refetch();
              recommendationsQuery.refetch();
            }}
            disabled={profileQuery.isFetching}
            className="bg-white/10 hover:bg-white/20 text-white border-white/20 text-xs backdrop-blur-md"
          >
            <RefreshCw className={`size-3.5 mr-1.5 ${profileQuery.isFetching ? "animate-spin" : ""}`} />
            Làm mới
          </Button>
        </div>
      </div>

      {/* 2. Spaced Repetition Due Banner */}
      <DueReviewsBanner dueSkills={dueReviews} dueCount={dueCount} />

      {/* 3. Thẻ thống kê nhanh */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Độ thành thạo trung bình</span>
            <div className="size-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Gauge className="size-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-slate-900">{avgMastery}%</span>
            <span className="text-xs text-slate-400">/ 100%</span>
          </div>
          <div className="mt-2 text-[11px] text-slate-500">Tổng hợp từ 14 kỹ năng chuẩn</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Kỹ năng đã vững vàng</span>
            <div className="size-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="size-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-emerald-600">{masteredCount}</span>
            <span className="text-xs text-slate-400">/ {skills.length}</span>
          </div>
          <div className="mt-2 text-[11px] text-emerald-600">Đạt ngưỡng Mastered (&ge; 85%)</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Kỹ năng cần bổ túc</span>
            <div className="size-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <ShieldAlert className="size-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-rose-600">{needsPracticeCount}</span>
            <span className="text-xs text-slate-400">kỹ năng</span>
          </div>
          <div className="mt-2 text-[11px] text-rose-600">Cần ưu tiên ôn lại câu sai</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Tình huống mô phỏng yếu</span>
            <div className="size-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <GraduationCap className="size-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-black text-purple-600">{weakestScenarios.length}</span>
            <span className="text-xs text-slate-400">tình huống</span>
          </div>
          <div className="mt-2 text-[11px] text-purple-600">Thường xuyên bị điểm 0-1</div>
        </div>
      </div>

      {/* 4. Khối nội dung chính: 2 Cột */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Cột trái: Biểu đồ Radar + Danh sách kỹ năng (7 cột) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-2">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Biểu đồ Năng lực Toàn diện (14 Kỹ năng)
                </h3>
                <p className="text-xs text-slate-500">
                  Bấm vào từng điểm trên biểu đồ để xem chi tiết mức độ thành thạo
                </p>
              </div>
            </div>

            <SkillRadarChart
              skills={skills}
              onSelectSkill={(s) => setSelectedSkill(s)}
              selectedSkillCode={selectedSkill?.skillCode}
            />

            <div className="mt-6 pt-4 border-t border-slate-100">
              <SkillBreakdownList
                skills={skills}
                onSelectSkill={(s) => setSelectedSkill(s)}
                selectedSkillCode={selectedSkill?.skillCode}
              />
            </div>
          </div>
        </div>

        {/* Cột phải: Playlist video mô phỏng yếu + Gợi ý câu hỏi (5 cột) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Card Playlist Mô phỏng Yếu nhất */}
          <WeakestSimulationPlaylist
            items={weakestScenarios}
            isLoading={simPlaylistQuery.isFetching}
            onRefresh={() => simPlaylistQuery.refetch()}
          />

          {/* Card Gợi ý Câu hỏi Thích ứng Bayes */}
          <AdaptiveRecommendationCard
            items={recommendations}
            licenseClass={selectedLicense}
          />
        </div>
      </div>
    </div>
  );
}
