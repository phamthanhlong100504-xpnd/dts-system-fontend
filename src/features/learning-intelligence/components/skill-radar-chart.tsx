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

  const total = skills.length || 1;
  const rows = Math.floor((total - 1) / 2);
  const width = 820;
  const height = Math.max(354, rows * 30 + 54);
  const centerX = width / 2;
  const centerY = height / 2;
  const radius = 140;
  const levels = [1, 0.75, 0.5, 0.25];

  // Tính toạ độ các đỉnh polygon cho từng điểm
  const points = useMemo(() => {
    return skills.map((skill, index) => {
      const angle = (2 * Math.PI * index) / total - Math.PI / 2;
      const mastery = Math.max(0.05, Math.min(1.0, skill.masteryScore ?? 0.5));
      const r = radius * mastery;
      const x = centerX + r * Math.cos(angle);
      const y = centerY + r * Math.sin(angle);

      // Dàn đều nhãn hai bên để các tên dài không đè lên nhau.
      const pole = index === 0 || index * 2 === total;
      const side = index * 2 < total ? 1 : -1;
      const row = Math.min(index, total - index) - 1;
      const labelY = pole
        ? index === 0 ? 11 : height - 11
        : rows < 2 ? centerY : 43 + row * (height - 86) / (rows - 1);
      const labelX = pole ? centerX : centerX + side * (radius + 17);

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
        pole,
        side,
      };
    });
  }, [skills, total, centerX, centerY, radius, height, rows]);

  const polygonPath = useMemo(() => {
    if (points.length === 0) return "";
    return points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ") + " Z";
  }, [points]);

  return (
    <div className="relative flex flex-col items-center justify-center">
      <div className="mx-auto w-full max-w-[820px] overflow-x-auto [scrollbar-width:thin]">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          aria-label="Biểu đồ mức độ nắm vững theo chủ đề"
          className="h-auto w-full min-w-[700px] select-none"
        >
          <defs>
            <linearGradient id="radarFill" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0758d9" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.1" />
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
              <polygon
                key={level}
                points={levelPoints}
                fill={level === 0.75 || level === 0.25 ? "#f7faff" : "#ffffff"}
                stroke="#d7e3f5"
                strokeWidth="1"
              />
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
              stroke="#dbe5f6"
              strokeWidth="1"
            />
          ))}

          {/* Vùng Polygon phủ điểm thành thạo */}
          {points.length > 0 && (
            <path
              d={polygonPath}
              fill="url(#radarFill)"
              stroke="#0758d9"
              strokeWidth="2"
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
                    r="9"
                    fill={pointColor}
                    fillOpacity="0.2"
                  />
                )}

                {/* Nốt điểm */}
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isSelected || isHovered ? "5.5" : "4"}
                  fill={pointColor}
                  stroke="#ffffff"
                  strokeWidth="1.75"
                  className="transition-all duration-150"
                />

                <circle cx={p.x} cy={p.y} r="9" fill="transparent" />
                <title>{shortName} · {scorePercent}%</title>
                <g>
                  {!p.pole && (
                    <polyline
                      points={[p.axisX, p.axisY, p.labelX - 16 * p.side, p.labelY, p.labelX - 6 * p.side, p.labelY].join(" ")}
                      fill="none"
                      stroke="#d5e2f5"
                    />
                  )}
                  <foreignObject
                    x={p.pole || p.side < 0 ? 0 : p.labelX}
                    y={p.labelY - 11}
                    width={p.pole ? width : Math.min(p.labelX, width - p.labelX)}
                    height={22}
                  >
                    <div className={cn(
                      "flex items-center gap-1 whitespace-nowrap text-[14.5px] leading-[22px] tracking-[-0.02em]",
                      p.pole ? "justify-center" : p.side < 0 && "justify-end",
                      isSelected || isHovered ? "text-[#0758d9] font-semibold" : "text-[#344054] font-medium"
                    )}>
                      <span className="truncate">{shortName}</span>
                      <span className="shrink-0">· {scorePercent}%</span>
                    </div>
                  </foreignObject>
                </g>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Chú thích màu sắc tối giản, đồng bộ */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-5 sm:gap-x-9 gap-y-2 text-[14px] font-medium text-[#344054]">
        <span className="inline-flex items-center gap-2">
          <span className="size-[9px] rounded-full bg-[#0758d9]" /> Đã vững
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-[9px] rounded-full bg-[#3b82f6]" /> Đang tiến bộ
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-[9px] rounded-full bg-[#e11d48]" /> Cần ôn thêm
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-[9px] rounded-full bg-[#94a3b8]" /> Chưa luyện
        </span>
      </div>

      {/* Tooltip hiển thị chi tiết khi hover */}
      {hoveredSkill && (
        <div className="pointer-events-none absolute bottom-8 z-10 px-4 py-2 rounded-xl border border-[#d8e0f1] bg-white text-[#10192c] text-[14.5px] shadow-md flex flex-wrap items-center justify-center gap-2">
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
