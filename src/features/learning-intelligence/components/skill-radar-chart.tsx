"use client";

import React, { useMemo, useState } from "react";
import type { LearnerSkillProfile } from "../types";
import { SKILL_METADATA_MAP } from "../types";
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
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.48" />
            <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.22" />
          </linearGradient>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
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
                strokeWidth={level === 1.0 ? "2" : "1.25"}
                strokeDasharray={level < 1.0 ? "4 4" : undefined}
              />
              <text
                x={centerX + 8}
                y={centerY - levelR + 14}
                className="text-[13px] fill-slate-500 font-semibold select-none"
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
            strokeWidth="1.25"
          />
        ))}

        {/* Vùng Polygon phủ điểm thành thạo */}
        {points.length > 0 && (
          <path
            d={polygonPath}
            fill="url(#radarFill)"
            stroke="#2563eb"
            strokeWidth="3"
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

          let pointColor = "#2563eb";
          if (p.skill.proficiencyStatus === "MASTERED") pointColor = "#16a34a";
          else if (p.skill.proficiencyStatus === "NEEDS_PRACTICE") pointColor = "#dc2626";
          else if (p.skill.proficiencyStatus === "DEVELOPING") pointColor = "#ea580c";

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
                  r="14"
                  fill={pointColor}
                  fillOpacity="0.25"
                  className="animate-pulse"
                />
              )}

              {/* Nốt điểm */}
              <circle
                cx={p.x}
                cy={p.y}
                r={isSelected || isHovered ? "8" : "5.5"}
                fill={pointColor}
                stroke="#ffffff"
                strokeWidth="2.5"
                className="transition-all duration-150"
              />

              {/* Nhãn văn bản tên kỹ năng */}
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
                    ? "fill-blue-700 font-bold text-[15px]"
                    : isHovered
                    ? "fill-slate-950 font-bold text-[15px]"
                    : "fill-slate-700"
                )}
              >
                {shortName.length > 28 ? shortName.slice(0, 27) + "…" : shortName}
                <tspan className="fill-slate-500 font-bold"> ({scorePercent}%)</tspan>
              </text>
            </g>
          );
        })}
      </svg>

      {/* Chú thích màu sắc dễ nhìn khi trình chiếu */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm font-medium text-slate-600">
        <span className="inline-flex items-center gap-2">
          <span className="size-3 rounded-full bg-emerald-600" /> Thành thạo (≥85%)
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-3 rounded-full bg-orange-600" /> Đang tiến bộ
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-3 rounded-full bg-red-600" /> Cần ôn luyện
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-3 rounded-full bg-blue-600" /> Chưa đủ dữ liệu
        </span>
      </div>

      {/* Tooltip hiển thị chi tiết khi hover */}
      {hoveredSkill && (
        <div className="mt-3 px-5 py-2.5 rounded-xl bg-slate-900/95 text-white text-sm sm:text-base shadow-lg backdrop-blur-sm flex flex-wrap items-center justify-center gap-4">
          <span className="font-bold text-blue-300">
            {SKILL_METADATA_MAP[hoveredSkill.skillCode]?.name || hoveredSkill.skillCode}
          </span>
          <span className="h-4 w-px bg-slate-700" />
          <span>Điểm: <strong className="text-white">{Math.round(hoveredSkill.masteryScore * 100)}%</strong></span>
          <span className="h-4 w-px bg-slate-700" />
          <span>Đã làm: <strong className="text-white">{hoveredSkill.totalAttemptsCount}</strong> lượt</span>
        </div>
      )}
    </div>
  );
}
