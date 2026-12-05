"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, BookOpen, Clock3, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { learningStyles } from "@/features/simulations/components/learning-ui";
import { cn } from "@/lib/utils";
import { learningWorkspaceHref } from "../workspace/learning-navigation";
import { workspaceIcon, workspaceCard, learningType, workspaceSpacing, workspaceTitle } from "../workspace/learning-presentation";
import type { LearningDomain } from "../workspace/workspace-scope";
import type { PracticeResult } from "./practice-result";
import type { PracticeResultReader } from "./practice-result-source";
import { ResultSyncBanner } from "./result-sync-banner";
import { SimulationResultReview, SimulationResultSummary } from "./simulation-practice-result";
import { TheoryResultReview, TheoryResultSummary } from "./theory-practice-result";

function ResultFrame({ domain, children }: { domain: LearningDomain; children: React.ReactNode }) {
  return (
    <section className={cn("font-dts mx-auto w-full max-w-[1240px] px-6 pb-10 pt-4 lg:px-8", workspaceSpacing)}>
      <header>
        <Link href={learningWorkspaceHref(domain)} className={learningStyles.back}>
          <ArrowLeft className="size-4" aria-hidden="true" /> Về Trung tâm học tập AI
        </Link>
        <h1 className={cn(workspaceTitle, "mt-3")}>Kết quả bài luyện</h1>
      </header>
      {children}
    </section>
  );
}

export function PracticeResultNotice({ domain, detail = "Chưa thể xác nhận kết quả bài luyện.", onCheck, loading }: {
  domain: LearningDomain; detail?: string; onCheck?: () => void; loading?: boolean;
}) {
  return (
    <ResultFrame domain={domain}>
      <div className={cn(workspaceCard, "flex flex-wrap items-center justify-between gap-3")}>
        <p className={learningType.body} role="status">{detail}</p>
        {onCheck && <Button variant="outline" disabled={loading} onClick={onCheck}>Kiểm tra lại</Button>}
      </div>
    </ResultFrame>
  );
}

export function PracticeResultView({ reader }: { reader: PracticeResultReader }) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<{ reader: PracticeResultReader; attempt: number; result: PracticeResult | null }>();
  useEffect(() => {
    const abort = new AbortController();
    const publish = (result: PracticeResult | null) => {
      if (!abort.signal.aborted) setLoaded({ reader, attempt, result });
    };
    void reader.read(abort.signal).then(publish, () => publish(null));
    return () => abort.abort();
  }, [reader, attempt]);

  const { domain } = reader.scope;
  const current = loaded?.reader === reader && loaded.attempt === attempt ? loaded : undefined;
  const result = current?.result;
  if (!result) return <PracticeResultNotice domain={domain} loading={!current}
    detail={!current ? "Đang tải kết quả bài luyện…" : undefined}
    onCheck={() => setAttempt((value) => value + 1)} />;

  const Icon = result.domain === "theory" ? BookOpen : Video;
  const elapsed = result.elapsedSeconds;
  const elapsedLabel = elapsed !== undefined && Number.isSafeInteger(elapsed) && elapsed >= 0
    ? `${Math.floor(elapsed / 60)} phút ${elapsed % 60} giây` : null;
  return (
    <ResultFrame domain={domain}>
      <section className={cn(workspaceCard, "space-y-4")}>
        <div className="flex items-start gap-[0.5cm]">
          <span className={workspaceIcon}><Icon className="size-4" aria-hidden="true" /></span>
          <div className="min-w-0">
            <p className={learningType.label}>{result.status === "ended" ? "Đã kết thúc bài luyện" : "Hoàn thành bài luyện"}</p>
            <h2 className={cn(learningType.sectionTitle, "break-words")}>{result.title}</h2>
            {elapsedLabel && <p className={cn(learningType.body, "mt-1 flex items-center gap-1.5")}>
              <Clock3 className="size-4" aria-hidden="true" />{elapsedLabel}
            </p>}
          </div>
        </div>
        {result.domain === "theory" ? <TheoryResultSummary result={result} /> : <SimulationResultSummary result={result} />}
      </section>
      <ResultSyncBanner key={`sync:${result.resultId}`} resultId={result.resultId} reader={reader} />
      {result.domain === "theory" ? <TheoryResultReview key={`review:${result.resultId}`} result={result} />
        : <SimulationResultReview key={`review:${result.resultId}`} result={result} />}
    </ResultFrame>
  );
}
