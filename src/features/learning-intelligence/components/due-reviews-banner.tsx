"use client";

import React from "react";
import type { LearnerSkillProfile } from "../types";
import { SKILL_METADATA_MAP } from "../types";
import { ArrowRight, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

interface DueReviewsBannerProps {
  dueSkills: LearnerSkillProfile[];
  dueCount: number;
  licenseClass: string;
}

export function DueReviewsBanner({ dueSkills, dueCount, licenseClass }: DueReviewsBannerProps) {
  if (dueCount === 0) return null;

  const skillCodes = dueSkills
    .map((s) => s.skillCode)
    .filter(Boolean)
    .join(",");
  const practiceHref = `/adaptive-learning/practice?mode=due&licenseClass=${encodeURIComponent(licenseClass)}${
    skillCodes ? `&skills=${encodeURIComponent(skillCodes)}` : ""
  }`;

  return (
    <div className="rounded-2xl border border-[#c7d7fe] bg-[#f5f8ff] p-6 shadow-xs">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="size-12 rounded-xl bg-[#eef2ff] text-[#0758d9] flex items-center justify-center shrink-0 border border-[#d8e0f1]">
            <BellRing className="size-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h4 className="text-lg font-bold text-[#0b1427]">
                Gợi ý ôn tập lại kiến thức
              </h4>
              <span className="text-sm font-semibold px-3 py-1 rounded-full bg-[#e0eaff] text-[#0758d9]">
                {dueCount} chủ đề nên xem lại
              </span>
            </div>
            <p className="text-base text-[#344054] mt-1.5 leading-relaxed">
              Bạn nên ôn lại các phần sau để ghi nhớ chắc hơn trước khi thi:{" "}
              <strong className="font-semibold text-[#0b1427]">
                {dueSkills
                  .slice(0, 3)
                  .map((s) => SKILL_METADATA_MAP[s.skillCode]?.name || s.skillCode)
                  .join(", ")}
                {dueSkills.length > 3 ? ` và ${dueSkills.length - 3} chủ đề khác` : ""}.
              </strong>
            </p>
          </div>
        </div>

        <Link href={practiceHref} className="shrink-0">
          <Button
            size="lg"
            className="bg-[#0758d9] hover:bg-[#0649b8] text-white text-base font-semibold h-11 px-6 rounded-xl shadow-xs cursor-pointer"
          >
            Ôn luyện ngay <ArrowRight className="size-4 ml-2" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
