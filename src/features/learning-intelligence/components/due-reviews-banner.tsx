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
    <div className="rounded-2xl border border-amber-200 bg-linear-to-r from-amber-50 to-orange-50 p-4.5 shadow-xs mb-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="size-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <BellRing className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-bold text-amber-950">
                Nhắc nhở ôn tập chống quên (Spaced Repetition)
              </h4>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-200 text-amber-900">
                {dueCount} kỹ năng đến hạn
              </span>
            </div>
            <p className="text-xs text-amber-800 mt-1">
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
            size="sm"
            className="bg-amber-600 hover:bg-amber-700 text-white text-xs h-9 px-4 shadow-xs"
          >
            Ôn luyện ngay <ArrowRight className="size-3.5 ml-1" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
