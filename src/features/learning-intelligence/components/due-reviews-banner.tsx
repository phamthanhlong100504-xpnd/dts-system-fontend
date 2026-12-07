"use client";

import React from "react";
import type { LearnerSkillProfile } from "../types";
import { SKILL_METADATA_MAP } from "../types";
import { AlertTriangle, ArrowRight, BellRing, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

interface DueReviewsBannerProps {
  dueSkills: LearnerSkillProfile[];
  dueCount: number;
}

export function DueReviewsBanner({ dueSkills, dueCount }: DueReviewsBannerProps) {
  if (dueCount === 0) return null;

  return (
    <div className="rounded-3xl border border-amber-200 bg-linear-to-r from-amber-50 to-orange-50 p-6 shadow-xs">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
        <div className="flex items-start gap-4">
          <div className="size-12 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <BellRing className="size-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h4 className="text-lg font-bold text-amber-950">
                Nhắc nhở ôn tập chống quên (Spaced Repetition)
              </h4>
              <span className="text-sm font-bold px-3 py-1 rounded-full bg-amber-200 text-amber-950">
                {dueCount} kỹ năng đến hạn
              </span>
            </div>
            <p className="text-base text-amber-900 mt-1.5 leading-relaxed">
              Theo quy luật đường cong lãng quên Ebbinghaus, bạn nên ôn lại ngay các kỹ năng:{" "}
              <strong>
                {dueSkills
                  .slice(0, 3)
                  .map((s) => SKILL_METADATA_MAP[s.skillCode]?.name || s.skillCode)
                  .join(", ")}
                {dueSkills.length > 3 ? ` và ${dueSkills.length - 3} kỹ năng khác` : ""}.
              </strong>
            </p>
          </div>
        </div>

        <Link href="/practice" className="shrink-0">
          <Button
            size="lg"
            className="bg-amber-600 hover:bg-amber-700 text-white text-base font-semibold h-11 px-6 shadow-xs"
          >
            Ôn luyện ngay <ArrowRight className="size-4 ml-2" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
