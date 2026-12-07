"use client";

import React from "react";
import Link from "next/link";
import { RecommendedScenarioItem } from "../types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertCircle, Film, Play, RefreshCw, Sparkles } from "lucide-react";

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
    <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-7 shadow-xs flex flex-col h-full">
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
        <div className="flex items-start gap-3.5 min-w-0">
          <div className="size-11 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <Film className="size-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h3 className="text-xl font-bold text-slate-900">
                Top Tình huống Mô phỏng Yếu nhất
              </h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-100 text-purple-700 inline-flex items-center gap-1 whitespace-nowrap">
                <Sparkles className="size-3.5" /> AI Tuyển chọn
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-1">
              Các video học viên hay bị 0 điểm hoặc bấm sai thời điểm phản xạ
            </p>
          </div>
        </div>

        {onRefresh && (
          <Button
            variant="outline"
            size="default"
            onClick={onRefresh}
            disabled={isLoading}
            className="text-slate-600 hover:text-slate-900 h-10 px-4 text-sm font-medium shrink-0"
          >
            <RefreshCw className={`size-4 mr-1.5 ${isLoading ? "animate-spin" : ""}`} />
            Làm mới
          </Button>
        )}
      </div>

      <div className="divide-y divide-slate-100 mt-3 max-h-[540px] overflow-y-auto overflow-x-hidden pr-1">
        {items.map((item) => {
          const targetUrl = `/practice/simulations/scenarios/${item.scenarioId || item.scenarioNumber}`;

          return (
            <div
              key={item.scenarioNumber}
              className="py-4 px-3 flex items-center justify-between gap-4 group hover:bg-slate-50/80 rounded-2xl transition-colors"
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="size-12 rounded-xl bg-slate-100 text-slate-800 font-bold text-base flex items-center justify-center shrink-0 group-hover:bg-purple-100 group-hover:text-purple-700 transition-colors">
                  #{item.scenarioNumber}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h5 className="text-base sm:text-lg font-bold text-slate-900">
                      {item.title || `Tình huống mô phỏng số ${item.scenarioNumber}`}
                    </h5>
                    {item.chapterId && (
                      <Badge variant="outline" className="text-xs px-2.5 py-0.5 border-slate-200 text-slate-600 font-medium">
                        Chương {item.chapterId}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-start gap-2 mt-1.5 text-sm text-rose-600 leading-snug">
                    <AlertCircle className="size-4 shrink-0 mt-0.5" />
                    <span className="break-words">{item.reason}</span>
                  </div>
                </div>
              </div>

              <Link href={targetUrl} className="shrink-0">
                <Button
                  size="default"
                  className="bg-purple-600 hover:bg-purple-700 text-white shrink-0 shadow-xs text-sm font-semibold h-10 px-4"
                >
                  <Play className="size-3.5 fill-white mr-1.5" /> Luyện tập
                </Button>
              </Link>
            </div>
          );
        })}

        {items.length === 0 && !isLoading && (
          <div className="py-12 text-center text-slate-500 text-base">
            Chưa có tình huống yếu nào được phát hiện. Hãy làm bài để hệ thống phân tích phản xạ của bạn.
          </div>
        )}
      </div>
    </div>
  );
}
