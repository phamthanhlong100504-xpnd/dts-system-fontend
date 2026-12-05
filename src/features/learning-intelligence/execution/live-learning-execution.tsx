"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { SimulationScenarioPage } from "@/features/simulations/components/simulation-learning-pages";
import { getExamResult, getExamSession } from "@/features/practice/practice-service";
import { useAuthStore } from "@/stores/auth-store";
import { createPracticeResultReader } from "../practice-result/practice-result-source";
import { practiceExecutionHref, type PracticeResult, type PracticeResultSync } from "../practice-result/practice-result";
import { PracticeResultNotice, PracticeResultView } from "../practice-result/practice-result-view";
import { learningWorkspaceHref } from "../workspace/learning-navigation";
import { readForLearner, useWorkspaceIdentity } from "../workspace/use-workspace";
import { learningScopeKey, learningWorkspaceKey, normalizeLearningLicense, type LearningDomain, type LearningScope } from "../workspace/workspace-scope";
import { workspaceCard, workspaceTitle } from "../workspace/learning-presentation";
import { cancelLearningSimulationAttempt, isLearningUuid, readLearningExecution, readLearningSimulationAttempt, readLearningSimulationResult, readTheorySync, reconcileLearningSimulationItem,
  startLearningSimulationItem, type LearningExecution, type SimulationExecutionItem } from "./learning-execution-api";

const terminal = (status: string) => ["COMPLETED", "ABANDONED"].includes(status);
const settledItem = (item: SimulationExecutionItem) => ["APPLIED", "ABANDONED"].includes(item.status);

export function LiveLearningExecution({ executionId, domain, result = false }: {
  executionId: string; domain: LearningDomain; result?: boolean;
}) {
  const userId = useAuthStore((state) => state.user?.id);
  const stored = useAuthStore((state) => state.user?.selectedLicenseClass);
  const identity = useWorkspaceIdentity(userId ?? "", Boolean(userId) && stored === undefined);
  const licenseClass = stored === undefined ? identity.data : normalizeLearningLicense(stored);
  if (!isLearningUuid(executionId)) return <PracticeResultNotice domain={domain} detail="Mã phiên luyện không hợp lệ." />;
  if (!userId || !licenseClass) return <PracticeResultNotice domain={domain} detail="Chưa xác nhận được tài khoản và hạng bằng lái." />;
  const scope = { userId, licenseClass, domain };
  return result ? <LiveResult key={JSON.stringify([scope, executionId])} scope={scope} executionId={executionId} />
    : <Execution key={JSON.stringify([scope, executionId])} scope={scope} executionId={executionId} />;
}

function Execution({ scope, executionId }: { scope: LearningScope; executionId: string }) {
  const client = useQueryClient();
  const [action, setAction] = useState<"idle" | "busy" | "failed">("idle");
  const active = useRef(false);
  const query = useQuery({
    queryKey: [...learningScopeKey(scope), "execution", executionId],
    retry: false, gcTime: 0,
    queryFn: ({ signal }) => readForLearner(scope.userId, signal, async ({ signal }) => {
      const data = await readLearningExecution(scope, executionId, signal);
      const item = "items" in data ? data.items.find((item) => !settledItem(item)) : undefined;
      const attempt = item && item.status !== "START_PENDING" ? await readLearningSimulationAttempt(item, signal) : null;
      const receipt = item && attempt?.status === "COMPLETED" ? await readLearningSimulationResult(item, signal) : null;
      const exam = "sourceSessionId" in data && isLearningUuid(data.sourceSessionId) ? await getExamSession(data.sourceSessionId, signal) : undefined;
      if (exam && (exam.examId !== ("sourceSessionId" in data ? data.sourceSessionId : null) ||
          normalizeLearningLicense(exam.examType) !== scope.licenseClass || exam.mode !== "ADAPTIVE")) {
        throw Error("Theory session scope mismatch");
      }
      return { data, item, attempt, receipt, exam };
    }),
    refetchInterval: (query) => query.state.data?.item?.attemptId && !query.state.data.receipt ? 3000 : false,
  });

  async function change(item: SimulationExecutionItem, command: "start" | "reconcile" | "cancel") {
    if (active.current) return;
    active.current = true;
    setAction("busy");
    try {
      await readForLearner(scope.userId, new AbortController().signal, async ({ signal }) => {
        if (command === "cancel") {
          const key = JSON.stringify(["dts:learning-simulation-cancel", scope.userId, item.itemId]);
          const eventId = sessionStorage.getItem(key) ?? crypto.randomUUID();
          sessionStorage.setItem(key, eventId);
          await cancelLearningSimulationAttempt(item, eventId, signal);
        }
        if (command !== "start") {
          const result = await reconcileLearningSimulationItem(executionId, item, signal);
          if (result.status !== "APPLIED" && result.status !== "ABANDONED") throw Error("Simulation result pending");
          await client.invalidateQueries({ queryKey: learningWorkspaceKey });
        } else await startLearningSimulationItem(executionId, item, signal);
      });
      await query.refetch({ throwOnError: true });
      setAction("idle");
    } catch { setAction("failed"); }
    finally { active.current = false; }
  }

  if (!query.data || query.isError) return <PracticeResultNotice domain={scope.domain}
    loading={query.isPending} detail={query.isPending ? "Đang mở phiên luyện…" : "Không tải được phiên luyện AI."}
    onCheck={() => void query.refetch()} />;
  const { data, item, attempt, receipt, exam } = query.data;
  const href = practiceExecutionHref(executionId, scope.domain, true)!;
  const finished = terminal(data.status) || exam?.status === "COMPLETED" || exam?.status === "TIMEOUT";
  const examHref = "sourceSessionId" in data && isLearningUuid(data.sourceSessionId)
    ? "/practice/exam/" + data.sourceSessionId + "?aiExecution=" + executionId : null;
  return (
    <main className="font-dts mx-auto w-full max-w-[1240px] space-y-4 px-6 pb-10 pt-4">
      <Link className="text-sm font-semibold text-primary" href={learningWorkspaceHref(scope.domain)}>Về Trung tâm học tập AI</Link>
      <section className={workspaceCard}>
        <h1 className={workspaceTitle}>{scope.domain === "theory" ? "Luyện lý thuyết cùng AI" : "Luyện mô phỏng cùng AI"}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {finished ? <Button asChild><Link href={href}>Xem kết quả</Link></Button>
            : examHref ? <Button asChild><Link href={examHref}>Vào bài luyện</Link></Button>
            : item ? <>
                <p>Tình huống {item.position}/{("items" in data && data.items.length) || 0}</p>
                {(!item.attemptId || item.status === "START_PENDING") && <Button disabled={action === "busy"} onClick={() => void change(item, "start")}>Bắt đầu tình huống</Button>}
                {(receipt?.status === "COMPLETED" || attempt?.status === "CANCELLED") && <Button disabled={action === "busy"} onClick={() => void change(item, "reconcile")}>{attempt?.status === "CANCELLED" ? "Xác nhận kết thúc" : "Xác nhận và tiếp tục"}</Button>}
                {attempt && attempt.status !== "COMPLETED" && attempt.status !== "CANCELLED" && (
                  <Button variant="outline" disabled={action === "busy"} onClick={() => {
                    if (window.confirm("Kết thúc bài luyện mô phỏng hiện tại?")) void change(item, "cancel");
                  }}>Kết thúc bài luyện</Button>
                )}
                <Button variant="outline" disabled={action === "busy"} onClick={() => void query.refetch()}>Kiểm tra lại</Button>
              </> : <p role="status">Đang chờ xác nhận phiên luyện.</p>}
          {action === "failed" && <p role="status">Chưa xác nhận được thao tác. Bạn có thể kiểm tra lại.</p>}
        </div>
      </section>
      {!finished && item?.attemptId && item.status !== "START_PENDING" && !receipt && attempt?.status !== "CANCELLED" && (
        <SimulationScenarioPage scenarioId={item.scenarioId} attemptId={item.attemptId} />
      )}
    </main>
  );
}

async function practiceResult(scope: LearningScope, data: LearningExecution, signal: AbortSignal): Promise<PracticeResult | null> {
  const identity = { scope, executionId: data.executionId, resultId: data.executionId };
  if ("items" in data) {
    if (!terminal(data.status)) return null;
    const items = await Promise.all(data.items.map(async (item) => {
      const result = await readLearningSimulationResult(item, signal);
      return {
        id: item.itemId, title: "Tình huống " + item.position,
        outcome: result?.status === "COMPLETED" ? { score: result.score, reaction: result.score > 0 ? "IN_WINDOW" as const : result.responseRecorded ? "UNKNOWN" as const : "NO_RESPONSE" as const } : null,
        replayUrl: item.attemptId ? "/practice/simulations/scenarios/" + item.scenarioId + "?attempt=" + item.attemptId : undefined,
      };
    }));
    return { ...identity, domain: "simulation", title: "Bài luyện mô phỏng", status: data.status === "ABANDONED" ? "ended" : "finished", items };
  }
  if (!isLearningUuid(data.sourceSessionId)) return null;
  const session = await getExamSession(data.sourceSessionId, signal);
  if (session.examId !== data.sourceSessionId || normalizeLearningLicense(session.examType) !== scope.licenseClass ||
      session.mode !== "ADAPTIVE" || (session.status !== "COMPLETED" && session.status !== "TIMEOUT")) return null;
  const result = await getExamResult(data.sourceSessionId, signal);
  if (result.examId !== data.sourceSessionId || normalizeLearningLicense(result.examType) !== scope.licenseClass || !result.answers?.length) return null;
  return {
    ...identity, domain: "theory", title: "Bài luyện lý thuyết", status: data.status === "ABANDONED" ? "ended" : "finished",
    questions: result.answers.map((answer) => ({
      id: answer.questionId === undefined ? "" : String(answer.questionId), text: answer.questionText ?? "",
      outcome: !answer.selectedAnswer ? "unanswered" : answer.isCorrect ? "correct" : "wrong",
      options: (answer.options ?? []).flatMap(({ label, text }) => label ? [{ id: label, label, text: text ?? "" }] : []),
      selectedId: answer.selectedAnswer || undefined, correctId: answer.correctAnswer || undefined,
      image: answer.imageUrl, explanation: answer.explanation, critical: answer.isCritical,
    })),
  };
}

function LiveResult({ scope, executionId }: { scope: LearningScope; executionId: string }) {
  const client = useQueryClient();
  const reader = useMemo(() => {
    const read = (signal: AbortSignal) => readForLearner(scope.userId, signal, ({ signal }) => readLearningExecution(scope, executionId, signal));
    return createPracticeResultReader(scope, executionId, {
      async readExecution(_scope, _id, signal) {
        const data = await read(signal);
        if ("items" in data && !terminal(data.status)) return { status: "active", scope, executionId, title: "Phiên luyện" };
        return { status: data.status === "ABANDONED" ? "ended" : "finished", scope, executionId,
          readableResultId: executionId, title: "Kết quả bài luyện" };
      },
      async readResult(_scope, _id, _resultId, signal) {
        return readForLearner(scope.userId, signal, async ({ signal }) => {
          const value = await practiceResult(scope, await readLearningExecution(scope, executionId, signal), signal);
          if (!value) throw Error("Result is not final");
          return value;
        });
      },
      async readSync(_scope, _id, resultId, signal) {
        return readForLearner(scope.userId, signal, async ({ signal }) => {
          const data = await readLearningExecution(scope, executionId, signal);
          let state: PracticeResultSync["state"];
          if ("items" in data) {
            state = data.items.some((item) => item.status === "APPLIED") && data.items.every(settledItem) ? "APPLIED" : "RECONCILIATION_REQUIRED";
          } else {
            const sync = await readTheorySync(data, signal);
            state = sync.syncStatus === "APPLIED" ? "APPLIED" : sync.reason ? "RECONCILIATION_REQUIRED" : "PENDING";
          }
          return { scope, executionId, resultId, state, allRequiredApplied: state === "APPLIED" };
        });
      },
      invalidateProgress() { void client.invalidateQueries({ queryKey: learningWorkspaceKey }); },
    });
  }, [client, executionId, scope]);
  return <PracticeResultView reader={reader} />;
}
