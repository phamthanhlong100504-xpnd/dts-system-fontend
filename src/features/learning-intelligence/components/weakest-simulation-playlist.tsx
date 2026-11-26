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
    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
      <div className="flex items-center justify-between pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="size-9 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
            <Film className="size-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Top Tình huống Mô phỏng Yếu nhất
              </h3>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-purple-100 text-purple-700 flex items-center gap-1">
                <Sparkles className="size-3" /> AI Tuyển chọn
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Các video học viên hay bị 0 điểm hoặc bấm sai thời điểm phản xạ
            </p>
          </div>
        </div>

        {onRefresh && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onRefresh}
            disabled={isLoading}
            className="text-slate-500 hover:text-slate-800"
          >
            <RefreshCw className={`size-3.5 mr-1 ${isLoading ? "animate-spin" : ""}`} />
            Làm mới
          </Button>
        )}
      </div>

      <div className="divide-y divide-slate-100 mt-2 max-h-[460px] overflow-y-auto pr-1">
        {items.map((item) => {
          const targetUrl = `/practice/simulations/scenarios/${item.scenarioId || item.scenarioNumber}`;

          return (
            <div
              key={item.scenarioNumber}
              className="py-3.5 flex items-center justify-between gap-4 group hover:bg-slate-50/70 -mx-2 px-2 rounded-xl transition-colors"
            >
              <div className="flex items-start gap-3">
                <div className="size-9 rounded-lg bg-slate-100 text-slate-700 font-bold text-sm flex items-center justify-center shrink-0 group-hover:bg-purple-100 group-hover:text-purple-700 transition-colors">
                  #{item.scenarioNumber}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h5 className="text-sm font-semibold text-slate-800 line-clamp-1">
                      {item.title || `Tình huống mô phỏng số ${item.scenarioNumber}`}
                    </h5>
                    {item.chapterId && (
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 border-slate-200 text-slate-500">
                        Chương {item.chapterId}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mt-1 text-xs text-rose-600">
                    <AlertCircle className="size-3 shrink-0" />
                    <span>{item.reason}</span>
                  </div>
                </div>
              </div>

              <Link href={targetUrl}>
                <Button
                  size="sm"
                  className="bg-purple-600 hover:bg-purple-700 text-white shrink-0 shadow-xs text-xs h-8 px-3"
                >
                  <Play className="size-3 fill-white mr-1.5" /> Luyện tập
                </Button>
              </Link>
            </div>
          );
        })}

        {items.length === 0 && !isLoading && (
          <div className="py-12 text-center text-slate-400 text-xs">
            Chưa có tình huống yếu nào được phát hiện. Hãy làm bài để hệ thống phân tích phản xạ của bạn.
          </div>
        )}
      </div>
    </div>
  );
}
