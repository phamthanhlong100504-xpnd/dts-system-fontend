"use client";

import React from "react";
import Link from "next/link";
import { RecommendedScenarioItem } from "../types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Film, Play, RefreshCw } from "lucide-react";

interface WeakestSimulationPlaylistProps {
  items: RecommendedScenarioItem[];
  isLoading?: boolean;
  onRefresh?: () => void;
}

// Chỉ định dạng lý do do API trả về. Không suy ra điểm từ mức ưu tiên.
const lowScoreReason =
  /^Tình huống đã làm điểm thấp \(trung bình ([0-4](?:[.,]\d+)?|5(?:[.,]0+)?)\/5 điểm\) [—–-] cần ưu tiên rèn luyện lại phản xạ\.$/;

function displayScenarioReason(reason: string) {
  const text = reason?.trim().replace(/\s+/g, " ") ?? "";
  const match = lowScoreReason.exec(text);
  if (match) {
    const score = match[1].replace(/[.,]0+$/, "").replace(".", ",");
    return (
      <>
        Điểm trung bình <strong className="font-semibold text-[#344054]">{score}/5</strong>
        {" · "}Cần luyện lại phản xạ
      </>
    );
  }

  switch (text) {
    case "Tình huống thuộc nhóm kỹ năng đang cần củng cố để duy trì phản xạ an toàn.":
      return "Củng cố kỹ năng phản xạ an toàn.";
    case "Tình huống mới thuộc nhóm kỹ năng còn yếu để kiểm tra phản xạ tình huống.":
      return "Tình huống mới giúp kiểm tra kỹ năng còn yếu.";
    case "Tình huống khám phá phản xạ theo tiêu chuẩn sát hạch.":
      return "Kiểm tra phản xạ theo chuẩn sát hạch.";
    default:
      return reason;
  }
}

export function WeakestSimulationPlaylist({
  items,
  isLoading,
  onRefresh,
}: WeakestSimulationPlaylistProps) {
  return (
    <div className="rounded-2xl border border-[#dce2ee] bg-white shadow-[0_3px_12px_rgba(31,41,55,0.05)] min-w-0 p-4 sm:px-5 sm:pt-[18px] sm:pb-1">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 border-b border-[#e4eaf3] pb-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="hidden sm:flex size-[35px] rounded-[10px] bg-[#eef4ff] text-[#0758d9] items-center justify-center shrink-0">
            <Film className="size-[19px]" />
          </div>
          <h3 className="text-[16.5px] sm:text-[17.5px] font-bold tracking-[-0.02em] text-[#10192c]">
            Tình huống mô phỏng cần luyện thêm
          </h3>
        </div>

        {onRefresh && (
          <Button
            variant="outline"
            size="default"
            onClick={onRefresh}
            disabled={isLoading}
            className="border-[#d5e3ff] bg-[#eff4ff] text-[#0758d9] hover:bg-[#e0eaff] hover:text-[#0649b8] h-9 px-3.5 rounded-[10px] gap-2 text-[15px]/5 font-semibold shrink-0 cursor-pointer"
          >
            <RefreshCw className={`size-4 ${isLoading ? "animate-spin" : ""}`} />
            Cập nhật
          </Button>
        )}
        <p className="col-span-full text-[15px] text-[#475569]">
          Các tình huống bạn cần luyện lại để bấm đúng thời điểm.
        </p>
      </div>

      <div className="divide-y divide-[#e4eaf3] max-h-[410px] overflow-y-auto overflow-x-hidden [scrollbar-width:thin] [scrollbar-color:#c4d1e9_#f0f4fa]">
        {items.map((item, index) => {
          const targetUrl = `/practice/simulations/scenarios/${item.scenarioId || item.scenarioNumber}`;

          return (
            <div
              key={item.scenarioNumber}
              className="min-h-[82px] py-3 flex flex-col items-start min-[540px]:flex-row min-[540px]:items-center justify-between gap-2 sm:gap-3 hover:bg-[#f8faff] transition-colors"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="size-[34px] rounded-lg bg-[#eef4ff] text-[#0758d9] font-semibold flex items-center justify-center text-[15px]/5 shrink-0 tabular-nums">
                  {String(index + 1).padStart(2, "0")}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h5 className="text-[16.5px] font-bold text-[#10192c] break-words">
                      {item.title || `Tình huống ${item.scenarioNumber}`}
                    </h5>
                    {item.chapterId && (
                      <Badge variant="outline" className="text-[13.5px]/[18px] px-2.5 py-0.5 rounded-md border-transparent text-[#475569] font-medium bg-[#f1f4f9]">
                        Chương {item.chapterId}
                      </Badge>
                    )}
                  </div>
                  <p className="mt-1 text-[14.5px] leading-[22px] text-[#475569] break-words" title={item.reason}>
                    {displayScenarioReason(item.reason)}
                  </p>
                </div>
              </div>

              <Button
                asChild
                size="default"
                className="bg-[#0758d9] hover:bg-[#0649b8] text-white ml-12 min-[540px]:ml-0 text-[14.5px] font-semibold h-[34px] px-3.5 rounded-[10px] gap-2 cursor-pointer"
              >
                <Link href={targetUrl}>
                  <Play className="size-3 fill-white" /> Luyện tập
                </Link>
              </Button>
            </div>
          );
        })}

        {items.length === 0 && !isLoading && (
          <div className="py-10 text-center text-[#526482] text-[15px]/5">
            Chưa có tình huống nào cần lưu ý thêm. Hãy làm bài mô phỏng để hệ thống ghi nhận kết quả của bạn.
          </div>
        )}
      </div>
    </div>
  );
}
