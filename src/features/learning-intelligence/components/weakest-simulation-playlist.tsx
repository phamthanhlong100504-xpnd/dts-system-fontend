"use client";

import React from "react";
import Link from "next/link";
import { RecommendedScenarioItem } from "../types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertCircle, Film, Play, RefreshCw } from "lucide-react";

interface WeakestSimulationPlaylistProps {
  items: RecommendedScenarioItem[];
  isLoading?: boolean;
  onRefresh?: () => void;
}

export function WeakestSimulationPlaylist({
  items,
  isLoading,
  onRefresh,
}: WeakestSimulationPlaylistProps) {
  return (
    <div className="bg-white rounded-2xl border border-[#dce2ee] p-6 sm:p-7 shadow-sm flex flex-col h-full">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-[#eaecf0]">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="size-11 rounded-xl bg-[#eef2ff] text-[#0758d9] flex items-center justify-center shrink-0">
            <Film className="size-6" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xl font-bold text-[#0b1427]">
              Tình huống mô phỏng cần luyện thêm
            </h3>
            <p className="text-sm sm:text-base text-[#475467] mt-1">
              Các tình huống bạn chưa đạt điểm cao hoặc bấm sai thời điểm
            </p>
          </div>
        </div>

        {onRefresh && (
          <Button
            variant="outline"
            size="default"
            onClick={onRefresh}
            disabled={isLoading}
            className="border-[#d8e0f1] text-[#0758d9] hover:bg-[#eef2ff] h-10 px-4 text-sm font-semibold shrink-0 cursor-pointer"
          >
            <RefreshCw className={`size-4 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
            Cập nhật
          </Button>
        )}
      </div>

      <div className="divide-y divide-[#eaecf0] mt-3 max-h-[540px] overflow-y-auto overflow-x-hidden pr-1">
        {items.map((item) => {
          const targetUrl = `/practice/simulations/scenarios/${item.scenarioId || item.scenarioNumber}`;

          return (
            <div
              key={item.scenarioNumber}
              className="py-4 px-3 flex items-center justify-between gap-4 group hover:bg-[#f8faff] rounded-xl transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="size-12 rounded-xl bg-[#eef2ff] text-[#0758d9] font-bold text-base flex items-center justify-center shrink-0">
                  #{item.scenarioNumber}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h5 className="text-base sm:text-lg font-bold text-[#0b1427]">
                      {item.title || `Tình huống mô phỏng số ${item.scenarioNumber}`}
                    </h5>
                    {item.chapterId && (
                      <Badge variant="outline" className="text-xs px-2.5 py-0.5 border-[#dce2ee] text-[#475467] font-medium bg-white">
                        Chương {item.chapterId}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-start gap-2 mt-1.5 text-sm text-[#475467] leading-snug">
                    <AlertCircle className="size-4 shrink-0 mt-0.5 text-[#0758d9]" />
                    <span className="break-words">{item.reason}</span>
                  </div>
                </div>
              </div>

              <Link href={targetUrl} className="shrink-0">
                <Button
                  size="default"
                  className="bg-[#0758d9] hover:bg-[#0649b8] text-white shrink-0 shadow-xs text-sm font-semibold h-10 px-4 rounded-xl cursor-pointer"
                >
                  <Play className="size-3.5 fill-white mr-1.5" /> Luyện tập
                </Button>
              </Link>
            </div>
          );
        })}

        {items.length === 0 && !isLoading && (
          <div className="py-12 text-center text-[#667085] text-base">
            Chưa có tình huống nào cần lưu ý thêm. Hãy làm bài mô phỏng để hệ thống ghi nhận kết quả của bạn.
          </div>
        )}
      </div>
    </div>
  );
}
