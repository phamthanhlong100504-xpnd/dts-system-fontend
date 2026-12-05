"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { readForLearner } from "../workspace/use-workspace";
import type { LearningScope } from "../workspace/workspace-scope";
import { isLearningUuid, learningExecutionStorageKey, startLearningExecution } from "../execution/learning-execution-api";
import { learningIntelligenceApi } from "../learning-intelligence-service";
import { practiceExecutionHref } from "../practice-result/practice-result";
import { RecommendationPreviewView } from "./recommendation-preview";
import type { PracticeProposal, RecommendationRequest } from "./practice-recommendation";
import { loadRecommendation, previewOf, type RecommendationInput, type WireProposal } from "./recommendation-api";

export function LiveRecommendation({ scope, request, proposalId }: { scope: LearningScope; request: RecommendationRequest; proposalId?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [proposal, setProposal] = useState<PracticeProposal>();
  const [phase, setPhase] = useState<"idle" | "busy" | "unconfirmed">("idle");
  const inFlight = useRef(false);
  const [pendingProposal, setPendingProposal] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["learning-entry", scope.userId, scope.licenseClass, scope.domain, request, proposalId],
    retry: false, gcTime: 0,
    queryFn: ({ signal }) => readForLearner(scope.userId, signal, ({ signal }) => loadRecommendation(scope, request, proposalId, signal)),
  });

  async function run(work: (signal: AbortSignal) => Promise<void>) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPhase("busy");
    try {
      await readForLearner(scope.userId, new AbortController().signal, ({ signal }) => work(signal));
      setPhase("idle");
    } catch {
      setPhase("unconfirmed");
    } finally {
      inFlight.current = false;
    }
  }

  async function start(id: string, signal: AbortSignal) {
    setPendingProposal(id);
    const storageKey = learningExecutionStorageKey(scope, id);
    const key = sessionStorage.getItem(storageKey) ?? crypto.randomUUID();
    sessionStorage.setItem(storageKey, key);
    const execution = await startLearningExecution(scope, id, key, signal);
    signal.throwIfAborted();
    if (execution.status === "START_PENDING") throw Error("Start pending");
    setPendingProposal(null);
    sessionStorage.setItem(learningExecutionStorageKey(scope), execution.executionId);
    const href = practiceExecutionHref(execution.executionId, scope.domain, execution.status === "COMPLETED");
    if (href) router.push(href);
  }

  function prepare(input: RecommendationInput) {
    void run(async (signal) => {
      const wire = await learningIntelligenceApi.post<WireProposal>("/me/recommendations", input, { signal });
      if (!isLearningUuid(wire.proposalId) || wire.status !== "READY" || !wire.expiresAt) throw Error(wire.status);
      const next = { id: wire.proposalId, preview: previewOf(wire, scope, request, input.goal),
        validity: { status: "ready", expiresAt: wire.expiresAt } } satisfies PracticeProposal;
      sessionStorage.setItem(learningExecutionStorageKey(scope, next.id) + ":proposal", JSON.stringify(wire));
      signal.throwIfAborted();
      setProposal(next);
      if (!proposalId) router.replace("/practice/ai/recommendations/" + next.id + (params.size ? "?" + params.toString() : ""));
    });
  }

  const entry = query.data;
  const onRetry = () => pendingProposal ? void run((signal) => start(pendingProposal, signal))
    : entry?.kind === "preview" || entry?.kind === "cold-start" ? prepare(entry.input) : void query.refetch();
  const render = (state: Parameters<typeof RecommendationPreviewView>[0]["state"]) =>
    <RecommendationPreviewView scope={scope} request={request} state={state} />;

  if (phase === "busy") return render({ kind: "preparing" });
  if (phase === "unconfirmed") return render({ kind: "unconfirmed", onRetry });
  if (query.isPending) return render({ kind: "loading" });
  if (query.isError) return render({ kind: "failed", onRetry });
  const current = proposal ?? (entry?.kind === "proposal" ? entry.proposal : undefined);
  if (current) return render({ kind: "proposal", proposal: current, releaseId: current.preview.context.releaseId, now: query.dataUpdatedAt,
    onStart: () => void run((signal) => start(current.id, signal)),
    onRefresh: () => { setProposal(undefined); if (proposalId) router.replace("/practice/ai/recommendations" + (scope.domain === "simulation" ? "?domain=simulation" : "")); else void query.refetch(); } });
  if (entry?.kind === "plan") return <Button onClick={() => void run((signal) => start(entry.proposalId, signal))}>Bắt đầu bài luyện trong kế hoạch</Button>;
  if (entry?.kind === "resume") return <Button onClick={() => router.push(practiceExecutionHref(entry.executionId, scope.domain) ?? "/practice/ai")}>Mở phiên luyện</Button>;
  if (entry?.kind === "preview") return render({ kind: "preview", preview: entry.preview,
    releaseId: entry.preview.context.releaseId, onPrepare: () => prepare(entry.input) });
  if (entry?.kind === "cold-start") return render({ kind: "cold-start", onRetry: () => prepare(entry.input) });
  return render({ kind: entry?.kind === "insufficient" ? "insufficient" : "unavailable" });
}
