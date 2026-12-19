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
    <div className="rounded-2xl border border-[#d5e3ff] bg-[#eef4ff] p-4 sm:px-5">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="flex items-center gap-4">
          <div className="size-10 rounded-[10px] bg-[#e0eaff] text-[#0758d9] flex items-center justify-center shrink-0 border border-[#d8e0f1]">
            <BellRing className="size-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h4 className="text-[17px]/6 font-bold text-[#0b1427]">
                Gợi ý ôn tập lại kiến thức
              </h4>
              <span className="sr-only">
                {dueCount} chủ đề nên xem lại
              </span>
            </div>
            <p className="text-[15px]/5 text-[#475569] mt-0.5 leading-relaxed">
              Đã đến lúc ôn lại chủ đề{" "}
              <strong className="font-medium">
                {dueSkills
                  .slice(0, 3)
                  .map((s) => SKILL_METADATA_MAP[s.skillCode]?.name || s.skillCode)
                  .join(", ")}
                {dueSkills.length > 3 ? ` và ${dueSkills.length - 3} chủ đề khác` : ""}
              </strong>{" "}để ghi nhớ lâu hơn.
            </p>
          </div>
        </div>

        <Button
          asChild
          size="lg"
          className="bg-[#0758d9] hover:bg-[#0649b8] text-white text-[15px]/5 font-semibold h-10 px-4 gap-3 rounded-[10px] cursor-pointer"
        >
          <Link href={practiceHref}>
            Ôn luyện ngay <ArrowRight className="size-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
