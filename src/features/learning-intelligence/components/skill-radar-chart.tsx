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

  const size = 600;
  const center = size / 2;
  const radius = 175;
  const levels = [0.25, 0.5, 0.75, 1.0];

  const total = skills.length || 1;

  // Tính toạ độ các đỉnh polygon cho từng điểm
  const points = useMemo(() => {
    return skills.map((skill, index) => {
      const angle = (2 * Math.PI * index) / total - Math.PI / 2;
      const mastery = Math.max(0.05, Math.min(1.0, skill.masteryScore ?? 0.5));
      const r = radius * mastery;
      const x = center + r * Math.cos(angle);
      const y = center + r * Math.sin(angle);

      // Toạ độ ngoài cùng (cho nhãn) - khoảng cách thoáng để không bị đè
      const labelR = radius + 38;
      const labelX = center + labelR * Math.cos(angle);
      const labelY = center + labelR * Math.sin(angle);

      // Toạ độ trục đường kẻ
      const axisX = center + radius * Math.cos(angle);
      const axisY = center + radius * Math.sin(angle);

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
  }, [skills, total, center, radius]);

  const polygonPath = useMemo(() => {
    if (points.length === 0) return "";
    return points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ") + " Z";
  }, [points]);

  return (
    <div className="relative flex flex-col items-center justify-center p-4">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[500px] h-auto overflow-visible select-none"
      >
        <defs>
          <linearGradient id="radarFill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.25" />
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
            const x = center + levelR * Math.cos(angle);
            const y = center + levelR * Math.sin(angle);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          }).join(" ");

          return (
            <g key={level}>
              <polygon
                points={levelPoints}
                fill="none"
                stroke="#e2e8f0"
                strokeWidth={level === 1.0 ? "1.5" : "1"}
                strokeDasharray={level < 1.0 ? "3 3" : undefined}
              />
              <text
                x={center + 6}
                y={center - levelR + 10}
                className="text-[10px] fill-slate-400 font-medium select-none"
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
            x1={center}
            y1={center}
            x2={p.axisX}
            y2={p.axisY}
            stroke="#e2e8f0"
            strokeWidth="1"
          />
        ))}

        {/* Vùng Polygon phủ điểm thành thạo */}
        {points.length > 0 && (
          <path
            d={polygonPath}
            fill="url(#radarFill)"
            stroke="#2563eb"
            strokeWidth="2.5"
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
                  r="9"
                  fill={pointColor}
                  fillOpacity="0.25"
                  className="animate-pulse"
                />
              )}

              {/* Nốt điểm */}
              <circle
                cx={p.x}
                cy={p.y}
                r={isSelected || isHovered ? "5.5" : "4"}
                fill={pointColor}
                stroke="#ffffff"
                strokeWidth="2"
                className="transition-all duration-150"
              />

              {/* Nhãn văn bản tên kỹ năng */}
              <text
                x={p.labelX}
                y={p.labelY}
                textAnchor={
                  Math.abs(p.labelX - center) < 15
                    ? "middle"
                    : p.labelX > center
                    ? "start"
                    : "end"
                }
                dominantBaseline="central"
                className={cn(
                  "text-[11px] transition-colors select-none font-medium",
                  isSelected
                    ? "fill-blue-600 font-bold"
                    : isHovered
                    ? "fill-slate-900 font-semibold"
                    : "fill-slate-700"
                )}
              >
                {shortName.length > 26 ? shortName.slice(0, 25) + "…" : shortName}
                <tspan className="fill-slate-400 font-normal"> ({scorePercent}%)</tspan>
              </text>
            </g>
          );
        })}
      </svg>

      {/* Tooltip hiển thị chi tiết khi hover */}
      {hoveredSkill && (
        <div className="mt-3 px-3.5 py-2 rounded-lg bg-slate-900/90 text-white text-xs shadow-lg backdrop-blur-sm flex items-center gap-3">
          <span className="font-semibold text-blue-300">
            {SKILL_METADATA_MAP[hoveredSkill.skillCode]?.name || hoveredSkill.skillCode}
          </span>
          <span className="h-3 w-px bg-slate-700" />
          <span>Điểm: <strong>{Math.round(hoveredSkill.masteryScore * 100)}%</strong></span>
          <span className="h-3 w-px bg-slate-700" />
          <span>Đã làm: <strong>{hoveredSkill.totalAttemptsCount}</strong> lượt</span>
        </div>
      )}
    </div>
  );
}
