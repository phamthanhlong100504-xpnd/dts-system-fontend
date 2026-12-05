"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Clock3, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { learningAccent, learningIcon, workspaceCard, learningType } from "../workspace/learning-presentation";
import type { PracticeResultReader } from "./practice-result-source";

type SyncStatus = Awaited<ReturnType<PracticeResultReader["sync"]>> | "checking" | "unavailable" | "waiting";

const pollingIntervalMs = 2000;
const maxChecks = 4;

export function ResultSyncBanner({ resultId, reader }: { resultId: string; reader: PracticeResultReader }) {
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<SyncStatus>("checking");

  useEffect(() => {
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function check(index: number) {
      try {
        const state = await reader.sync(resultId, abort.signal);
        if (abort.signal.aborted) return;
        if (state === "PENDING" || state === "PROCESSING" || state === "EVIDENCE_READY") {
          if (index < maxChecks) {
            setStatus(state);
            timer = setTimeout(() => void check(index + 1), pollingIntervalMs);
          } else {
            setStatus("waiting");
          }
        } else {
          setStatus(state);
        }
      } catch {
        if (!abort.signal.aborted) setStatus("unavailable");
      }
    }
    void check(1);
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [reader, resultId, attempt]);

  const applied = status === "APPLIED";
  const needsCheck = status === "RETRY_PENDING" || status === "RECONCILIATION_REQUIRED" || status === "unavailable";
  const Icon = applied ? CheckCircle2 : needsCheck ? Info : Clock3;

  return (
    <section aria-label="Đồng bộ hồ sơ năng lực"
      className={cn(workspaceCard, "flex flex-wrap items-center justify-between gap-3 border-[#0758d9]/20 bg-[#0758d9]/6")}>
      <div className="flex min-w-0 items-center gap-3" role="status">
        <span className={cn(learningIcon, "size-8")}><Icon className="size-4" aria-hidden="true" /></span>
        <p className={cn(learningType.itemTitle, learningAccent)}>
          {applied ? "Hồ sơ năng lực đã được cập nhật."
            : needsCheck ? "Chưa xác nhận cập nhật hồ sơ năng lực."
            : "Đang cập nhật hồ sơ năng lực."}
        </p>
      </div>
      {(needsCheck || status === "waiting") && (
        <Button variant="outline" onClick={() => { setStatus("checking"); setAttempt((value) => value + 1); }}>Kiểm tra lại</Button>
      )}
    </section>
  );
}
