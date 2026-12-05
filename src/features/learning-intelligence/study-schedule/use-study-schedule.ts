"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { readForLearner } from "../workspace/use-workspace";
import { learningWorkspaceKey } from "../workspace/workspace-scope";
import {
  canChangeStudyPlan, validReviewSchedule, validStudyPlan,
  type ScheduleCapabilities, type ScheduleScope, type StudyPlanAction,
} from "./study-schedule";
import { writeStudyPlan, type StudyScheduleSource } from "./study-schedule-source";

function scheduleKey({ userId, licenseClass }: ScheduleScope) {
  return [...learningWorkspaceKey, "study-schedule", userId, licenseClass] as const;
}

export function invalidateStudySchedule(client: QueryClient, scope: ScheduleScope) {
  return client.invalidateQueries({ queryKey: scheduleKey(scope) });
}

export function useStudySchedule(
  scope: ScheduleScope, capability: ScheduleCapabilities, section: "plan" | "reviews", source?: StudyScheduleSource,
) {
  const client = useQueryClient();
  const planKey = [...scheduleKey(scope), "plan", capability.simulationEnabled] as const;
  const plan = useQuery({
    queryKey: planKey,
    enabled: !!source && section === "plan",
    gcTime: 0,
    retry: false,
    queryFn: ({ signal }) => readForLearner(scope.userId, signal, async ({ signal }) => {
      const snapshot = await source!.readPlan(scope, signal);
      if (!validStudyPlan(snapshot, scope, capability)) throw Error("Invalid study plan");
      return snapshot;
    }),
  });
  const reviews = useQuery({
    queryKey: [...scheduleKey(scope), "reviews"],
    enabled: !!source,
    gcTime: 0,
    retry: false,
    queryFn: ({ signal }) => readForLearner(scope.userId, signal, async ({ signal }) => {
      const snapshot = await source!.readReviews(scope, signal);
      if (!validReviewSchedule(snapshot, scope)) throw Error("Invalid review schedule");
      return snapshot;
    }),
  });

  const inFlight = useRef<AbortController | null>(null);
  const unconfirmed = useRef(false);
  const [phase, setPhase] = useState<"ready" | "pending" | "unconfirmed">("ready");

  useEffect(() => () => { inFlight.current?.abort(); }, []);

  async function refreshPlan() {
    if (inFlight.current) return;
    const result = await plan.refetch();
    if (result.isSuccess) {
      unconfirmed.current = false;
      setPhase("ready");
    }
  }

  async function changePlan(action: StudyPlanAction) {
    const snapshot = plan.data;
    if (!source || !snapshot || inFlight.current || unconfirmed.current || plan.isFetching || plan.isError ||
        !canChangeStudyPlan(snapshot, action)) return false;
    const abort = new AbortController();
    inFlight.current = abort;
    setPhase("pending");
    try {
      await client.cancelQueries({ queryKey: planKey, exact: true });
      const after = await readForLearner(scope.userId, abort.signal, ({ signal }) =>
        writeStudyPlan(source, scope, capability, snapshot, action, signal));
      if (after) {
        client.setQueryData(planKey, after);
        return true;
      }
      return false;
    } catch {
      if (!abort.signal.aborted) unconfirmed.current = true;
      return false;
    } finally {
      inFlight.current = null;
      if (!abort.signal.aborted) setPhase(unconfirmed.current ? "unconfirmed" : "ready");
    }
  }

  return { available: !!source, plan, reviews, phase, refreshPlan, changePlan };
}
