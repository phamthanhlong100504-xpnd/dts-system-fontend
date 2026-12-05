"use client";

import { useState } from "react";
import { ChevronDown, Video } from "lucide-react";
import { cn } from "@/lib/utils";
import { simulationReactionLabels } from "../simulation-playlist/simulation-playlist";
import { learningAccent, learningIcon, workspaceCard, learningType } from "../workspace/learning-presentation";
import { simulationResultTotals, type SimulationPracticeResult } from "./practice-result";

const numberFormat = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

export function SimulationResultSummary({ result }: { result: SimulationPracticeResult }) {
  const { scored, total, average } = simulationResultTotals(result.items);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <dl className="grid grid-cols-2 gap-3">
        <div><dt className={learningType.body}>Có kết quả</dt><dd className={learningType.sectionTitle}>{scored}/{total}</dd></div>
        <div><dt className={learningType.body}>Điểm trung bình</dt><dd className={learningType.sectionTitle}>{average === null ? "—" : `${numberFormat.format(average)}/5`}</dd></div>
      </dl>
      <div>
        <p className={learningType.body}>Điểm từng tình huống (0–5)</p>
        <ol className="mt-1 flex min-h-14 flex-wrap items-end gap-1.5">
          {result.items.map(({ id, title, outcome }, index) => (
            <li key={id} className="flex min-w-6 flex-col items-center"
              aria-label={`${title}, ${outcome ? `${outcome.score}/5` : "chưa có kết quả"}`}>
              <span aria-hidden="true" className="flex h-10 w-3 items-end rounded-sm bg-muted">
                {outcome && <span className="w-full rounded-sm bg-[#0758d9]" style={{ height: `${20 * outcome.score}%` }} />}
              </span>
              <span aria-hidden="true" className={cn("text-[11px] tabular-nums", outcome ? learningAccent : "text-muted-foreground")}>
                {outcome ? index + 1 : "—"}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function SimulationResultReview({ result }: { result: SimulationPracticeResult }) {
  const [openId, setOpenId] = useState<string>();
  return (
    <section className={cn(workspaceCard, "space-y-3")}>
      <h2 className={learningType.sectionTitle}>Xem từng tình huống</h2>
      <ol className="divide-y divide-border">
        {result.items.map(({ id, title, outcome, replayUrl }, index) => (
          <li key={id} className="py-2">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <div className="flex min-w-0 items-center gap-3">
                <span className={cn(learningIcon, "size-8")}><Video className="size-4" aria-hidden="true" /></span>
                <div className="min-w-0">
                  <p className={cn(learningType.itemTitle, "break-words")}>{index + 1}. {title}</p>
                  <p className={learningType.body}>{outcome ? simulationReactionLabels[outcome.reaction] : "Chưa có kết quả"}</p>
                </div>
              </div>
              <p className={cn(learningType.itemTitle, "tabular-nums")}>{outcome ? `${outcome.score}/5` : "—"}</p>
            </div>
            {outcome && replayUrl && (
              <div className="mt-1">
                <button type="button" aria-expanded={openId === id} onClick={() => setOpenId(openId === id ? undefined : id)}
                  className={cn(learningType.label, "inline-flex min-h-9 items-center gap-2 rounded focus-visible:outline-2 focus-visible:outline-[#0758d9]")}>
                  {openId === id ? "Đóng video" : "Xem lại video"} <ChevronDown className="size-4" aria-hidden="true" />
                </button>
                {openId === id && (
                  <div className="mt-2 grid items-start gap-3 rounded-xl border border-border bg-muted/25 p-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                    <video key={id} src={replayUrl} aria-label={title} controls playsInline preload="none"
                      className="aspect-video w-full rounded-lg bg-black" />
                    <div className="space-y-2">
                      <h3 className={learningType.itemTitle}>Kết quả tình huống</h3>
                      <p className={learningType.sectionTitle}>{outcome.score}/5 điểm</p>
                      <p className={learningType.body}>{simulationReactionLabels[outcome.reaction]}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
