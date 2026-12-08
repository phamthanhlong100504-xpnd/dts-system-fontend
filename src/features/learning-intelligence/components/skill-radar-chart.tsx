"use client";

import React, { useMemo, useState } from "react";
import {
  isImprovingStatus,
  isMasteredStatus,
  isNeedsPracticeStatus,
  SKILL_METADATA_MAP,
  type LearnerSkillProfile,
} from "../types";
import { cn } from "@/lib/utils";

interface SkillRadarChartProps {
  skills: LearnerSkillProfile[];
  onSelectSkill?: (skill: LearnerSkillProfile) => void;
  selectedSkillCode?: string | null;
}

export function SkillRadarChart({
  skills,
  onSelectSkill,
  selectedSkillCode,
}: SkillRadarChartProps) {
  const [hoveredSkill, setHoveredSkill] = useState<LearnerSkillProfile | null>(null);

  const width = 960;
  const height = 660;
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = 215;
  const levels = [0.25, 0.5, 0.75, 1.0];

  const total = skills.length || 1;

  // Tính toạ độ các đỉnh polygon cho từng điểm
  const points = useMemo(() => {
    return skills.map((skill, index) => {
      const angle = (2 * Math.PI * index) / total - Math.PI / 2;
      const mastery = Math.max(0.05, Math.min(1.0, skill.masteryScore ?? 0.5));
      const r = radius * mastery;
      const x = centerX + r * Math.cos(angle);
      const y = centerY + r * Math.sin(angle);

      // Toạ độ ngoài cùng (cho nhãn) - khoảng cách thoáng để không bị đè
      const labelR = radius + 34;
      const labelX = centerX + labelR * Math.cos(angle);
      const labelY = centerY + labelR * Math.sin(angle);

      // Toạ độ trục đường kẻ
      const axisX = centerX + radius * Math.cos(angle);
      const axisY = centerY + radius * Math.sin(angle);

      return {
        skill,
        x,
        y,
        axisX,
        axisY,
        labelX,
        labelY,
        angle,
      };
    });
  }, [skills, total, centerX, centerY, radius]);

  const polygonPath = useMemo(() => {
    if (points.length === 0) return "";
    return points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ") + " Z";
  }, [points]);

  return (
    <div className="relative flex flex-col items-center justify-center py-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full max-w-[960px] h-auto overflow-visible select-none"
      >
        <defs>
          <linearGradient id="radarFill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0758d9" stopOpacity="0.34" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.16" />
          </linearGradient>
        </defs>

        {/* Các vòng đa giác đồng tâm */}
        {levels.map((level) => {
          const levelR = radius * level;
          const levelPoints = skills.map((_, index) => {
            const angle = (2 * Math.PI * index) / total - Math.PI / 2;
            const x = centerX + levelR * Math.cos(angle);
            const y = centerY + levelR * Math.sin(angle);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          }).join(" ");

          return (
            <g key={level}>
              <polygon
                points={levelPoints}
                fill="none"
                stroke={level === 1.0 ? "#cbd5e1" : "#e2e8f0"}
                strokeWidth={level === 1.0 ? "1.75" : "1.2"}
                strokeDasharray={level < 1.0 ? "4 4" : undefined}
              />
              <text
                x={centerX + 8}
                y={centerY - levelR + 14}
                className="text-[13px] fill-slate-400 font-semibold select-none"
              >
                {Math.round(level * 100)}%
              </text>
            </g>
          );
        })}

        {/* Các tia trục từ tâm ra ngoài */}
        {points.map((p, index) => (
          <line
            key={index}
            x1={centerX}
            y1={centerY}
            x2={p.axisX}
            y2={p.axisY}
            stroke="#e2e8f0"
            strokeWidth="1.2"
          />
        ))}

        {/* Vùng Polygon phủ điểm thành thạo */}
        {points.length > 0 && (
          <path
            d={polygonPath}
            fill="url(#radarFill)"
            stroke="#0758d9"
            strokeWidth="2.75"
            strokeLinejoin="round"
            className="transition-all duration-300"
          />
        )}

        {/* Các nốt tròn dữ liệu và nhãn */}
        {points.map((p) => {
          const isSelected = selectedSkillCode === p.skill.skillCode;
          const isHovered = hoveredSkill?.skillCode === p.skill.skillCode;
          const meta = SKILL_METADATA_MAP[p.skill.skillCode];
          const shortName = meta?.name || p.skill.skillCode;
          const scorePercent = Math.round((p.skill.masteryScore ?? 0.5) * 100);

          let pointColor = "#94a3b8";
          if (isMasteredStatus(p.skill.proficiencyStatus)) pointColor = "#0758d9";
          else if (isNeedsPracticeStatus(p.skill.proficiencyStatus)) pointColor = "#e11d48";
          else if (isImprovingStatus(p.skill.proficiencyStatus)) pointColor = "#3b82f6";

          return (
            <g
              key={p.skill.skillCode}
              className="cursor-pointer group"
              onClick={() => onSelectSkill?.(p.skill)}
              onMouseEnter={() => setHoveredSkill(p.skill)}
              onMouseLeave={() => setHoveredSkill(null)}
            >
              {/* Vòng sáng ngoài khi hover/active */}
              {(isHovered || isSelected) && (
                <circle
                  cx={p.x}
                  cy={p.y}
                  r="13"
                  fill={pointColor}
                  fillOpacity="0.2"
                />
              )}

              {/* Nốt điểm */}
              <circle
                cx={p.x}
                cy={p.y}
                r={isSelected || isHovered ? "7.5" : "5.5"}
                fill={pointColor}
                stroke="#ffffff"
                strokeWidth="2.5"
                className="transition-all duration-150"
              />

              {/* Nhãn văn bản tên chủ đề */}
              <text
                x={p.labelX}
                y={
                  Math.abs(p.labelX - centerX) < 18
                    ? p.labelY + (p.labelY < centerY ? -14 : 14)
                    : p.labelY
                }
                textAnchor={
                  Math.abs(p.labelX - centerX) < 18
                    ? "middle"
                    : p.labelX > centerX
                    ? "start"
                    : "end"
                }
                dominantBaseline="central"
                className={cn(
                  "text-[14px] transition-colors select-none font-semibold",
                  isSelected
                    ? "fill-[#0758d9] font-bold text-[15px]"
                    : isHovered
                    ? "fill-[#0b1427] font-bold text-[15px]"
                    : "fill-[#344054]"
                )}
              >
                {shortName.length > 28 ? shortName.slice(0, 27) + "…" : shortName}
                <tspan className="fill-[#667085] font-semibold"> ({scorePercent}%)</tspan>
              </text>
            </g>
          );
        })}
      </svg>

      {/* Chú thích màu sắc tối giản, đồng bộ */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-7 gap-y-2 text-sm font-medium text-[#344054]">
        <span className="inline-flex items-center gap-2">
          <span className="size-3 rounded-full bg-[#0758d9]" /> Đã vững (≥85%)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-3 rounded-full bg-[#3b82f6]" /> Đang tiến bộ
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-3 rounded-full bg-[#e11d48]" /> Cần ôn thêm
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-3 rounded-full bg-[#94a3b8]" /> Chưa luyện
        </span>
      </div>

      {/* Tooltip hiển thị chi tiết khi hover */}
      {hoveredSkill && (
        <div className="mt-3 px-5 py-2.5 rounded-xl border border-[#d8e0f1] bg-[#f5f8ff] text-[#0b1427] text-sm sm:text-base shadow-xs flex flex-wrap items-center justify-center gap-4">
          <span className="font-bold text-[#0758d9]">
            {SKILL_METADATA_MAP[hoveredSkill.skillCode]?.name || hoveredSkill.skillCode}
          </span>
          <span className="h-4 w-px bg-[#cbd5e1]" />
          <span>Mức nắm vững: <strong className="text-[#0b1427]">{Math.round(hoveredSkill.masteryScore * 100)}%</strong></span>
          <span className="h-4 w-px bg-[#cbd5e1]" />
          <span>Đã làm: <strong className="text-[#0b1427]">{hoveredSkill.totalAttemptsCount}</strong> câu</span>
        </div>
      )}
    </div>
  );
}
