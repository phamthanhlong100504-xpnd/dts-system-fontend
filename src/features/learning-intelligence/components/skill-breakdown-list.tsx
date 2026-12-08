"use client";

import React, { useState } from "react";
import {
  isImprovingStatus,
  isMasteredStatus,
  isNeedsPracticeStatus,
  SKILL_METADATA_MAP,
  type LearnerSkillProfile,
  type ProficiencyStatus,
} from "../types";
import { Badge } from "@/components/ui/badge";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  HelpCircle,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SkillBreakdownListProps {
  skills: LearnerSkillProfile[];
  onSelectSkill?: (skill: LearnerSkillProfile) => void;
  selectedSkillCode?: string | null;
}

export function SkillBreakdownList({
  skills,
  onSelectSkill,
  selectedSkillCode,
}: SkillBreakdownListProps) {
  const [filter, setFilter] = useState<string>("ALL");

  const counts = {
    ALL: skills.length,
    NEEDS_PRACTICE: skills.filter((s) => isNeedsPracticeStatus(s.proficiencyStatus)).length,
    DEVELOPING: skills.filter((s) => isImprovingStatus(s.proficiencyStatus)).length,
    MASTERED: skills.filter((s) => isMasteredStatus(s.proficiencyStatus)).length,
    INSUFFICIENT_DATA: skills.filter(
      (s) =>
        !isNeedsPracticeStatus(s.proficiencyStatus) &&
        !isImprovingStatus(s.proficiencyStatus) &&
        !isMasteredStatus(s.proficiencyStatus)
    ).length,
  };

  const filteredSkills = skills.filter((s) => {
    if (filter === "ALL") return true;
    if (filter === "NEEDS_PRACTICE") return isNeedsPracticeStatus(s.proficiencyStatus);
    if (filter === "DEVELOPING") return isImprovingStatus(s.proficiencyStatus);
    if (filter === "MASTERED") return isMasteredStatus(s.proficiencyStatus);
    return (
      !isNeedsPracticeStatus(s.proficiencyStatus) &&
      !isImprovingStatus(s.proficiencyStatus) &&
      !isMasteredStatus(s.proficiencyStatus)
    );
  });

  const getStatusBadge = (status: ProficiencyStatus) => {
    if (isMasteredStatus(status)) {
      return (
        <Badge className="bg-[#eef2ff] text-[#0758d9] border-[#c7d7fe] hover:bg-[#e0eaff] flex items-center gap-1.5 px-3 py-1 text-xs sm:text-sm font-semibold">
          <CheckCircle2 className="size-4" /> Đã vững
        </Badge>
      );
    }
    if (isImprovingStatus(status)) {
      return (
        <Badge className="bg-[#f0f7ff] text-[#1d4ed8] border-[#dbeafe] hover:bg-[#e0efff] flex items-center gap-1.5 px-3 py-1 text-xs sm:text-sm font-semibold">
          <TrendingUp className="size-4" /> Đang tiến bộ
        </Badge>
      );
    }
    if (isNeedsPracticeStatus(status)) {
      return (
        <Badge className="bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 flex items-center gap-1.5 px-3 py-1 text-xs sm:text-sm font-semibold">
          <AlertTriangle className="size-4" /> Cần ôn thêm
        </Badge>
      );
    }
    return (
      <Badge variant="outline" className="text-[#475467] border-[#dce2ee] flex items-center gap-1.5 px-3 py-1 text-xs sm:text-sm font-medium bg-[#f8fafc]">
        <HelpCircle className="size-4" /> Chưa luyện
      </Badge>
    );
  };

  return (
    <div className="space-y-5">
      {/* Thanh lọc trạng thái */}
      <div className="flex flex-wrap gap-2.5 border-b border-[#eaecf0] pb-4">
        {[
          { key: "ALL", label: `Tất cả (${counts.ALL})` },
          { key: "NEEDS_PRACTICE", label: `Cần ôn thêm (${counts.NEEDS_PRACTICE})` },
          { key: "DEVELOPING", label: `Đang tiến bộ (${counts.DEVELOPING})` },
          { key: "MASTERED", label: `Đã vững (${counts.MASTERED})` },
          { key: "INSUFFICIENT_DATA", label: `Chưa luyện (${counts.INSUFFICIENT_DATA})` },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={cn(
              "px-4 py-2 rounded-xl text-sm sm:text-base font-semibold transition-colors cursor-pointer",
              filter === tab.key
                ? "bg-[#0758d9] text-white shadow-xs"
                : "bg-[#f2f4f7] text-[#344054] hover:bg-[#e5e7eb]"
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Danh sách các chủ đề dạng lưới 2 cột rộng rãi */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredSkills.map((skill) => {
          const meta = SKILL_METADATA_MAP[skill.skillCode];
          const isSelected = selectedSkillCode === skill.skillCode;
          const scorePercent = Math.round((skill.masteryScore ?? 0.5) * 100);
          const accuracyPercent =
            skill.totalAttemptsCount > 0
              ? Math.round((skill.correctAttemptsCount / skill.totalAttemptsCount) * 100)
              : null;

          return (
            <div
              key={skill.skillCode}
              onClick={() => onSelectSkill?.(skill)}
              className={cn(
                "p-5 rounded-2xl border transition-all cursor-pointer bg-white flex flex-col justify-between",
                isSelected
                  ? "border-[#0758d9] ring-2 ring-[#eef2ff] shadow-sm"
                  : "border-[#dce2ee] hover:border-[#b9c6e2] hover:shadow-xs"
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base sm:text-lg font-bold text-[#0b1427]">
                        {meta?.name || skill.skillCode}
                      </h4>
                      {meta?.category === "critical" && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200">
                          Điểm liệt
                        </span>
                      )}
                      {meta?.category === "simulation" && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-[#eef2ff] text-[#0758d9]">
                          Mô phỏng
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-[#475467] mt-1 leading-relaxed">
                      {meta?.description || skill.explanationReason}
                    </p>
                  </div>
                  <div className="shrink-0">{getStatusBadge(skill.proficiencyStatus)}</div>
                </div>

                {/* Thanh mức độ nắm vững */}
                <div className="space-y-2 mt-4">
                  <div className="flex justify-between text-sm items-baseline">
                    <span className="text-[#475467] font-medium">Mức độ nắm vững</span>
                    <span className="text-base font-bold text-[#0b1427]">{scorePercent}%</span>
                  </div>
                  <div className="w-full bg-[#eaecf0] rounded-full h-2.5 overflow-hidden">
                    <div
                      className={cn(
                        "h-full rounded-full transition-all duration-300",
                        isNeedsPracticeStatus(skill.proficiencyStatus)
                          ? "bg-rose-500"
                          : isMasteredStatus(skill.proficiencyStatus) || isImprovingStatus(skill.proficiencyStatus)
                          ? "bg-[#0758d9]"
                          : "bg-slate-400"
                      )}
                      style={{ width: `${scorePercent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Thông số tóm tắt đơn giản, dễ hiểu */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4 pt-3 border-t border-[#eaecf0] text-sm text-[#475467]">
                <span className="flex items-center gap-1.5">
                  <BookOpen className="size-4 text-[#667085]" />
                  Đã làm: <strong className="text-[#0b1427]">{skill.totalAttemptsCount}</strong> câu (Đúng {skill.correctAttemptsCount})
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="size-4 text-[#667085]" />
                  Tỷ lệ đúng: <strong className="text-[#0b1427]">{accuracyPercent !== null ? `${accuracyPercent}%` : "Chưa có"}</strong>
                </span>
                {skill.totalAttemptsCount > 0 && (
                  <span className="flex items-center gap-1.5">
                    <Clock className="size-4 text-[#667085]" />
                    Ôn lại sau: <strong className="text-[#0b1427]">{skill.reviewIntervalDays} ngày</strong>
                  </span>
                )}
              </div>
            </div>
          );
        })}

        {filteredSkills.length === 0 && (
          <div className="col-span-full py-10 text-center text-base text-[#667085]">
            Không có chủ đề nào trong mục này.
          </div>
        )}
      </div>
    </div>
  );
}
