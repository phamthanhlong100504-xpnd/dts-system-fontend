"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, History } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { learningWorkspaceHref } from "../workspace/learning-navigation";
import { learningIcon, learningLink, workspaceCard, learningType } from "../workspace/learning-presentation";
import type { LearningScope } from "../workspace/workspace-scope";
import { matchesLearningScope, practiceExecutionHref } from "./practice-result";
import { readPracticeExecution, type ExecutionReader, type PracticeExecution } from "./practice-result-source";

export type ResumePracticeState = PracticeExecution | { status: "checking" | "unconfirmed" };

export function usePracticeResume(read: ExecutionReader, scope: LearningScope, executionId?: string) {
  const { userId, licenseClass, domain } = scope;
  const [attempt, setAttempt] = useState(0);
  const key = JSON.stringify([userId, licenseClass, domain, executionId, attempt]);
  const [loaded, setLoaded] = useState<{ key: string; state: ResumePracticeState }>();

  useEffect(() => {
    const abort = new AbortController();
    void readPracticeExecution(read, { userId, licenseClass, domain }, executionId, abort.signal).then(
      (state) => {
        if (!abort.signal.aborted) {
          setLoaded({ key, state: executionId && state.status === "none" ? { status: "unconfirmed" } : state });
        }
      },
      () => { if (!abort.signal.aborted) setLoaded({ key, state: { status: "unconfirmed" } }); },
    );
    return () => abort.abort();
  }, [read, userId, licenseClass, domain, executionId, key]);

  const state: ResumePracticeState = loaded?.key === key ? loaded.state : { status: "checking" };
  return { state, onCheck: () => setAttempt((previous) => previous + 1) };
}

export type ResumePracticeProps = {
  state: ResumePracticeState;
  onCheck?: () => void;
};

export function ResumePracticeCard({ scope, state, onCheck }: ResumePracticeProps & { scope: LearningScope }) {
  if (state.status === "none" || ("scope" in state && !matchesLearningScope(state.scope, scope))) return null;
  let heading = "Tiếp tục bài luyện";
  let detail = "Chưa thể xác nhận phiên luyện. Kiểm tra trạng thái để tiếp tục.";
  let link: { href: string; label: string } | undefined;

  if (state.status === "active") {
    heading = state.title;
    detail = state.cursorLabel ?? "Tiếp tục từ vị trí đã lưu.";
    const href = practiceExecutionHref(state.executionId, scope.domain);
    if (href) link = { href, label: "Tiếp tục luyện" };
  } else if (state.status === "finished" || state.status === "ended") {
    heading = state.title;
    detail = "Phiên luyện đã kết thúc.";
    const href = state.readableResultId ? practiceExecutionHref(state.executionId, scope.domain, true) : null;
    link = href ? { href, label: "Xem kết quả" }
      : { href: learningWorkspaceHref(scope.domain), label: "Về trung tâm học tập AI" };
  } else if (state.status === "checking" || state.status === "START_PENDING") {
    detail = "Đang khôi phục phiên luyện.";
  }

  return (
    <section aria-label="Tiếp tục bài luyện" className={cn(workspaceCard, "flex flex-wrap items-center justify-between gap-3 border-[#0758d9]/20")}>
      <div className="flex min-w-0 items-start gap-3">
        <span className={cn(learningIcon, "size-9")}><History className="size-4" aria-hidden="true" /></span>
        <div className="min-w-0">
          <h2 className={cn(learningType.itemTitle, "break-words")}>{heading}</h2>
          <p role="status" className={learningType.body}>{detail}</p>
        </div>
      </div>
      {link ? (
        <Link href={link.href} className={learningLink}>{link.label} <ArrowRight className="size-4" aria-hidden="true" /></Link>
      ) : onCheck && <Button type="button" variant="outline" onClick={onCheck} disabled={state.status === "checking"}>Kiểm tra lại</Button>}
    </section>
  );
}
