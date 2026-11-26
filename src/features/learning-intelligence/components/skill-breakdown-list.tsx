"use client";

import React, { useState } from "react";
import type { LearnerSkillProfile, ProficiencyStatus } from "../types";
import { SKILL_METADATA_MAP } from "../types";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  AlertTriangle,
  Award,
  BookOpen,
  Calendar,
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
    NEEDS_PRACTICE: skills.filter((s) => s.proficiencyStatus === "NEEDS_PRACTICE").length,
    DEVELOPING: skills.filter((s) => s.proficiencyStatus === "DEVELOPING").length,
    MASTERED: skills.filter((s) => s.proficiencyStatus === "MASTERED").length,
    INSUFFICIENT_DATA: skills.filter((s) => s.proficiencyStatus === "INSUFFICIENT_DATA").length,
  };

  const filteredSkills = skills.filter((s) => {
    if (filter === "ALL") return true;
    return s.proficiencyStatus === filter;
  });

  const getStatusBadge = (status: ProficiencyStatus) => {
    switch (status) {
      case "MASTERED":
        return (
          <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100 flex items-center gap-1">
            <CheckCircle2 className="size-3" /> Thành thạo
          </Badge>
        );
      case "DEVELOPING":
        return (
          <Badge className="bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100 flex items-center gap-1">
            <TrendingUp className="size-3" /> Đang tiến bộ
          </Badge>
        );
      case "NEEDS_PRACTICE":
        return (
          <Badge className="bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 flex items-center gap-1">
            <AlertTriangle className="size-3" /> Cần ôn luyện
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-slate-500 border-slate-200 flex items-center gap-1">
            <HelpCircle className="size-3" /> Chưa đủ dữ liệu
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Thanh tab lọc theo trạng thái */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { key: "ALL", label: `Tất cả (${counts.ALL})` },
          { key: "NEEDS_PRACTICE", label: `Cần ôn (${counts.NEEDS_PRACTICE})`, color: "text-rose-600" },
          { key: "DEVELOPING", label: `Tiến bộ (${counts.DEVELOPING})`, color: "text-amber-600" },
          { key: "MASTERED", label: `Thành thạo (${counts.MASTERED})`, color: "text-emerald-600" },
          { key: "INSUFFICIENT_DATA", label: `Chưa làm (${counts.INSUFFICIENT_DATA})`, color: "text-slate-500" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-medium transition-colors",
              filter === tab.key
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200",
              filter !== tab.key && tab.color
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Danh sách các kỹ năng */}
      <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1">
        {filteredSkills.map((skill) => {
          const meta = SKILL_METADATA_MAP[skill.skillCode];
          const isSelected = selectedSkillCode === skill.skillCode;
          const scorePercent = Math.round((skill.masteryScore ?? 0.5) * 100);
          const confidencePercent = Math.round((skill.confidenceScore ?? 0) * 100);

          return (
            <div
              key={skill.skillCode}
              onClick={() => onSelectSkill?.(skill)}
              className={cn(
                "p-3.5 rounded-xl border transition-all cursor-pointer bg-white",
                isSelected
                  ? "border-blue-500 ring-2 ring-blue-100 shadow-sm"
                  : "border-slate-200 hover:border-slate-300 hover:shadow-xs"
              )}
            >
              <div className="flex items-start justify-between gap-3 mb-2">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-semibold text-slate-900">
                      {meta?.name || skill.skillCode}
                    </h4>
                    {meta?.category === "critical" && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                        Điểm liệt
                      </span>
                    )}
                    {meta?.category === "simulation" && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-100 text-purple-700">
                        Mô phỏng
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {meta?.description || skill.explanationReason}
                  </p>
                </div>
                <div className="shrink-0">{getStatusBadge(skill.proficiencyStatus)}</div>
              </div>

              {/* Thanh điểm thành thạo */}
              <div className="space-y-1.5 mt-3">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-500 font-medium">Độ thành thạo (Mastery)</span>
                  <span className="font-bold text-slate-800">{scorePercent}%</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      skill.proficiencyStatus === "MASTERED"
                        ? "bg-emerald-500"
                        : skill.proficiencyStatus === "NEEDS_PRACTICE"
                        ? "bg-rose-500"
                        : skill.proficiencyStatus === "DEVELOPING"
                        ? "bg-amber-500"
                        : "bg-slate-300"
                    )}
                    style={{ width: `${scorePercent}%` }}
                  />
                </div>
              </div>

              {/* Thông số phụ: Lượt làm, độ tin cậy Bayes, chu kỳ Spaced Repetition */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 pt-2.5 border-t border-slate-100 text-[11px] text-slate-500">
                <span className="flex items-center gap-1">
                  <BookOpen className="size-3 text-slate-400" />
                  Đã làm: <strong>{skill.totalAttemptsCount}</strong> (Đúng: {skill.correctAttemptsCount})
                </span>
                <span className="flex items-center gap-1">
                  <Award className="size-3 text-slate-400" />
                  Độ tin cậy: <strong>{confidencePercent}%</strong>
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="size-3 text-slate-400" />
                  Chu kỳ ôn: <strong>{skill.reviewIntervalDays} ngày</strong>
                </span>
              </div>
            </div>
          );
        })}

        {filteredSkills.length === 0 && (
          <div className="py-8 text-center text-xs text-slate-400">
            Không có kỹ năng nào ở nhóm này.
          </div>
        )}
      </div>
    </div>
  );
}
