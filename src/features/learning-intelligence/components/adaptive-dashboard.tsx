"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useMe } from "@/features/auth/use-auth";
import { useLicenseByCode } from "@/features/license/use-license";
import { useSimulationCanLearn } from "@/features/simulations/simulation-access";
import { MP4_BANK } from "../learning-intelligence-service";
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
import {
  isImprovingStatus,
  isMasteredStatus,
  isNeedsPracticeStatus,
  SKILL_METADATA_MAP,
  type LearnerSkillProfile,
} from "../types";
import {
  AlertTriangle,
  BookOpen,
  Bot,
  CheckCircle2,
  Clock,
  Gauge,
  Video,
  HelpCircle,
  RefreshCw,
  ShieldAlert,
  Target,
  TrendingUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export function AdaptiveDashboard() {
  const selectedLicense = useLicenseStore((state) => state.selectedLicense) || "B2";
  const [selectedSkill, setSelectedSkill] = useState<LearnerSkillProfile | null>(null);

  // Queries
  const profileQuery = useLearnerProfile(selectedLicense);
  const { data: me } = useMe();
  const { license } = useLicenseByCode(selectedLicense);
  const allowed = useSimulationCanLearn();
  const userId = me?.id ?? "";
  const canSuggest = !!userId && allowed && me?.selectedLicenseClass === selectedLicense &&
    license?.code === selectedLicense && license.simulationEnabled === true &&
    license.simulationReady === true && license.simulationBankVersion === MP4_BANK;
  const simPlaylistQuery = useWeakestSimulationPlaylist(userId, selectedLicense, canSuggest);
  const dueReviewsQuery = useDueReviews(selectedLicense);
  const recommendationsQuery = useAdaptiveRecommendations(selectedLicense, 5);

  const skills = profileQuery.data?.skills || [];
  const weakestScenarios = simPlaylistQuery.data?.items || [];
  const dueReviews = dueReviewsQuery.data?.dueSkills || [];
  const dueCount = dueReviewsQuery.data?.dueCount || 0;
  const recommendations = recommendationsQuery.data?.items || [];

  // Tính các chỉ số tổng quan
  const masteredCount = skills.filter((s) => isMasteredStatus(s.proficiencyStatus)).length;
  const needsPracticeCount = skills.filter((s) => isNeedsPracticeStatus(s.proficiencyStatus)).length;
  const avgMastery = skills.length
    ? Math.round(
        (skills.reduce((acc, cur) => acc + (cur.masteryScore ?? 0.5), 0) / skills.length) * 100
      )
    : 50;

  // Chủ đề đang xem chi tiết bên cạnh biểu đồ
  const inspectedSkill =
    selectedSkill ||
    skills.find((s) => isNeedsPracticeStatus(s.proficiencyStatus)) ||
    skills.find((s) => s.totalAttemptsCount > 0) ||
    skills[0] ||
    null;
  const inspectedMeta = inspectedSkill ? SKILL_METADATA_MAP[inspectedSkill.skillCode] : undefined;
  const inspectedScore = inspectedSkill ? Math.round((inspectedSkill.masteryScore ?? 0.5) * 100) : 0;
  const inspectedAccuracy =
    inspectedSkill && inspectedSkill.totalAttemptsCount > 0
      ? Math.round((inspectedSkill.correctAttemptsCount / inspectedSkill.totalAttemptsCount) * 100)
      : null;

  return (
    <div className="font-dts w-full max-w-[1320px] mx-auto px-4 sm:px-6 py-8 space-y-6 text-[#0b1427]">
      {/* 1. Tiêu đề trang đồng bộ phong cách web hiện tại */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-[-0.025em] text-[#0b1427]">
            Đề xuất ôn tập cá nhân hóa
          </h1>
          <p className="mt-1.5 text-[16px] text-[#475569]">
            Theo dõi mức độ nắm vững kiến thức và nội dung cần ưu tiên cho hạng{" "}
            {selectedLicense}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <Button
            asChild
            variant="outline"
            size="default"
            className="bg-[#eef2ff] hover:bg-[#e0e7ff] text-[#0758d9] border-[#d8e0f1] text-[15px]/5 font-semibold h-10 px-3 sm:px-5 gap-2.5 rounded-[10px] cursor-pointer"
          >
            <Link href="/ai-assistant">
              <Bot className="size-4" />
              Hỏi trợ lý học tập
            </Link>
          </Button>

          <Button
            variant="outline"
            size="default"
            onClick={() => {
              profileQuery.refetch();
              if (canSuggest) void simPlaylistQuery.refetch();
              dueReviewsQuery.refetch();
              recommendationsQuery.refetch();
            }}
            disabled={profileQuery.isFetching}
            className="bg-white hover:bg-[#f8faff] text-[#344054] border-[#d8e0f1] text-[15px]/5 font-semibold h-10 px-3 sm:px-5 gap-2.5 rounded-[10px] cursor-pointer"
          >
            <RefreshCw className={`size-4 ${profileQuery.isFetching ? "animate-spin" : ""}`} />
            Cập nhật
          </Button>
        </div>
      </div>

      {/* 2. Nhắc nhở ôn tập nếu có chủ đề đến hạn */}
      <DueReviewsBanner dueSkills={dueReviews} dueCount={dueCount} licenseClass={selectedLicense} />

      {/* 3. Thẻ thống kê tổng quan — nền trắng, điểm nhấn xanh dương đồng nhất */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#dce2ee] bg-white shadow-[0_3px_12px_rgba(31,41,55,0.05)] px-3.5 py-4">
          <div className="flex min-h-8 items-center justify-between gap-2 lg:min-h-11 xl:min-h-8">
            <span className="text-[15px] leading-5 font-semibold text-[#344054]">Mức nắm vững trung bình</span>
            <div className="size-8 rounded-[10px] bg-[#eef4ff] text-[#0758d9] flex items-center justify-center shrink-0">
              <Gauge className="size-[17px]" />
            </div>
          </div>
          <div className="mt-3 flex justify-center items-baseline gap-2 tabular-nums">
            <span className="text-[29.5px] leading-[34px] font-bold text-[#0758d9]">{avgMastery}%</span>
          </div>
          <div className="mt-2.5 text-center text-[14px] leading-5 tracking-[-0.01em] text-balance text-[#526482]">
            Tính trên {skills.length || 21} chủ đề ôn tập
          </div>
        </div>

        <div className="rounded-2xl border border-[#dce2ee] bg-white shadow-[0_3px_12px_rgba(31,41,55,0.05)] px-3.5 py-4">
          <div className="flex min-h-8 items-center justify-between gap-2 lg:min-h-11 xl:min-h-8">
            <span className="text-[15px] leading-5 font-semibold text-[#344054]">Chủ đề đã vững</span>
            <div className="size-8 rounded-[10px] bg-[#eef4ff] text-[#0758d9] flex items-center justify-center shrink-0">
              <CheckCircle2 className="size-[17px]" />
            </div>
          </div>
          <div className="mt-3 flex justify-center items-baseline gap-2 tabular-nums">
            <span className="text-[29.5px] leading-[34px] font-bold text-[#0758d9]">{masteredCount}</span>
            <span className="text-[15px]/5 font-medium text-[#475569]">/ {skills.length || 21}</span>
          </div>
          <div className="mt-2.5 text-center text-[14px] leading-5 tracking-[-0.01em] text-balance text-[#526482]">Mức nắm vững từ 85% trở lên</div>
        </div>

        <div className="rounded-2xl border border-[#dce2ee] bg-white shadow-[0_3px_12px_rgba(31,41,55,0.05)] px-3.5 py-4">
          <div className="flex min-h-8 items-center justify-between gap-2 lg:min-h-11 xl:min-h-8">
            <span className="text-[15px] leading-5 font-semibold text-[#344054]">Chủ đề cần ôn thêm</span>
            <div className="size-8 rounded-[10px] bg-[#eef4ff] text-[#0758d9] flex items-center justify-center shrink-0">
              <ShieldAlert className="size-[17px]" />
            </div>
          </div>
          <div className="mt-3 flex justify-center items-baseline gap-2 tabular-nums">
            <span className="text-[29.5px] leading-[34px] font-bold text-[#0758d9]">{needsPracticeCount}</span>
            <span className="text-[15px]/5 font-medium text-[#475569]">chủ đề</span>
          </div>
          <div className="mt-2.5 text-center text-[14px] leading-5 tracking-[-0.01em] text-balance text-[#526482]">Ưu tiên các câu thường trả lời sai</div>
        </div>

        <div className="rounded-2xl border border-[#dce2ee] bg-white shadow-[0_3px_12px_rgba(31,41,55,0.05)] px-3.5 py-4">
          <div className="flex min-h-8 items-center justify-between gap-2 lg:min-h-11 xl:min-h-8">
            <span className="text-[15px] leading-5 font-semibold text-[#344054]">Tình huống cần luyện</span>
            <div className="size-8 rounded-[10px] bg-[#eef4ff] text-[#0758d9] flex items-center justify-center shrink-0">
              <Video className="size-[17px]" />
            </div>
          </div>
          <div className="mt-3 flex justify-center items-baseline gap-2 tabular-nums">
            <span className="text-[29.5px] leading-[34px] font-bold text-[#0758d9]">{weakestScenarios.length}</span>
            <span className="text-[15px]/5 font-medium text-[#475569]">tình huống</span>
          </div>
          <div className="mt-2.5 text-center text-[14px] leading-5 tracking-[-0.01em] text-balance text-[#526482]">Các tình huống mô phỏng có điểm thấp</div>
        </div>
      </div>

      {/* 4. Biểu đồ năng lực & chi tiết chủ đề đang chọn */}
      <section className="rounded-2xl border border-[#dce2ee] bg-white shadow-[0_3px_12px_rgba(31,41,55,0.05)] p-4 sm:px-[23px] sm:py-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#e4eaf3] mb-3">
          <div>
            <h2 className="text-[19px] font-bold text-[#0b1427]">
              Biểu đồ năng lực học tập ({skills.length || 21} chủ đề)
            </h2>
            <p className="text-[15px] text-[#475569] mt-1">
              Chọn một điểm trên biểu đồ để xem chi tiết chủ đề.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_400px] gap-6 items-center">
          <div className="min-w-0">
            <SkillRadarChart
              skills={skills}
              onSelectSkill={(s) => setSelectedSkill(s)}
              selectedSkillCode={inspectedSkill?.skillCode}
            />
          </div>

          <div className="min-w-0">
            {inspectedSkill ? (
              <div className="rounded-2xl border border-[#dfe7f6] bg-[#f7f9fe] p-4 sm:px-5 sm:py-[18px] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13.5px]/[18px] font-bold uppercase tracking-wider text-[#0758d9]">
                    Chủ đề đang xem
                  </span>
                  {isMasteredStatus(inspectedSkill.proficiencyStatus) ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[13.5px]/[18px] font-semibold bg-[#eef2ff] text-[#0758d9] border border-[#c7d7fe] shrink-0">
                      <CheckCircle2 className="size-4" /> Đã vững
                    </span>
                  ) : isNeedsPracticeStatus(inspectedSkill.proficiencyStatus) ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[13.5px]/[18px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 shrink-0">
                      <AlertTriangle className="size-4" /> Cần ôn thêm
                    </span>
                  ) : isImprovingStatus(inspectedSkill.proficiencyStatus) ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[13.5px]/[18px] font-semibold bg-[#f0f7ff] text-[#1d4ed8] border border-[#dbeafe] shrink-0">
                      <TrendingUp className="size-4" /> Đang tiến bộ
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[13.5px]/[18px] font-medium bg-white text-[#475467] border border-[#dce2ee] shrink-0">
                      <HelpCircle className="size-4" /> Chưa luyện
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-[20px] font-bold text-[#10192c] break-words">
                    {inspectedMeta?.name || inspectedSkill.skillCode}
                  </h3>
                  <p className="mt-1 text-[15px] text-[#475569] leading-relaxed">
                    {inspectedMeta?.description || inspectedSkill.explanationReason || "Tổng hợp dựa trên kết quả các bài bạn đã làm."}
                  </p>
                </div>

                <div className="bg-white rounded-xl border border-[#dce2ee] px-3.5 py-2.5 space-y-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-[15px]/5 font-semibold text-[#344054]">Mức độ nắm vững</span>
                    <span className="text-[22.5px] leading-6 font-bold text-[#0758d9]">{inspectedScore}%</span>
                  </div>
                  <div className="w-full bg-[#eaecf0] rounded-full h-[7px] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#0758d9] transition-all duration-300"
                      style={{ width: `${inspectedScore}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="bg-white rounded-xl border border-[#dce2ee] py-2.5 px-1 text-center break-words">
                    <div className="flex items-center justify-center text-[#0758d9] mb-1">
                      <BookOpen className="size-4" />
                    </div>
                    <div className="text-[15px]/5 sm:text-[17px]/6 font-bold text-[#0b1427]">
                      {inspectedSkill.correctAttemptsCount}/{inspectedSkill.totalAttemptsCount}
                    </div>
                    <div className="text-[13.5px]/[18px] font-medium text-[#475467] mt-0.5">Câu đúng</div>
                  </div>
                  <div className="bg-white rounded-xl border border-[#dce2ee] py-2.5 px-1 text-center break-words">
                    <div className="flex items-center justify-center text-[#0758d9] mb-1">
                      <Target className="size-4" />
                    </div>
                    <div className="text-[15px]/5 sm:text-[17px]/6 font-bold text-[#0b1427]">
                      {inspectedAccuracy !== null ? `${inspectedAccuracy}%` : "—"}
                    </div>
                    <div className="text-[13.5px]/[18px] font-medium text-[#475467] mt-0.5">Tỷ lệ đúng</div>
                  </div>
                  <div className="bg-white rounded-xl border border-[#dce2ee] py-2.5 px-1 text-center break-words">
                    <div className="flex items-center justify-center text-[#0758d9] mb-1">
                      <Clock className="size-4" />
                    </div>
                    <div className="text-[15px]/5 sm:text-[17px]/6 font-bold text-[#0b1427]">
                      {inspectedSkill.totalAttemptsCount > 0 ? `${inspectedSkill.reviewIntervalDays} ngày` : "—"}
                    </div>
                    <div className="text-[13.5px]/[18px] font-medium text-[#475467] mt-0.5">Ôn lại sau</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-[#dce2ee] p-8 text-center text-[17px]/6 text-[#667085]">
                Chưa có dữ liệu ôn tập để hiển thị.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 5. Hai cột gợi ý luyện tập */}
      <div className={canSuggest ? "grid grid-cols-1 min-[1100px]:grid-cols-2 gap-[22px] items-stretch" : "grid grid-cols-1"}>
        {canSuggest && (simPlaylistQuery.isError ? (
          <div role="alert" className="rounded-2xl border p-6">
            Chưa tải được gợi ý mô phỏng.
            <Button variant="outline" onClick={() => void simPlaylistQuery.refetch()}>Thử lại</Button>
          </div>
        ) : <WeakestSimulationPlaylist
          items={weakestScenarios}
          isLoading={simPlaylistQuery.isFetching}
          onRefresh={() => simPlaylistQuery.refetch()}
        />)}

        <AdaptiveRecommendationCard
          items={recommendations}
          licenseClass={selectedLicense}
        />
      </div>

      {/* 6. Danh sách chi tiết từng chủ đề ôn tập */}
      <section className="rounded-2xl border border-[#dce2ee] bg-white shadow-[0_3px_12px_rgba(31,41,55,0.05)] p-4 sm:px-[23px] sm:py-5">
        <div className="mb-3.5">
          <h2 className="text-[19px] font-bold text-[#0b1427]">
            Chi tiết từng chủ đề ôn tập
          </h2>
          <p className="text-[15px] text-[#475569] mt-1">
            Lọc theo mức độ nắm vững hoặc chọn một chủ đề để xem trên biểu đồ.
          </p>
        </div>

        <SkillBreakdownList
          skills={skills}
          onSelectSkill={(s) => setSelectedSkill(s)}
          selectedSkillCode={inspectedSkill?.skillCode}
        />
      </section>
    </div>
  );
}
