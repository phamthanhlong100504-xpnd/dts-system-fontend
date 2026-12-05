"use client";

import { useQuery } from "@tanstack/react-query";
import { readForLearner } from "../workspace/use-workspace";
import { learningScopeKey, type LearningScope } from "../workspace/workspace-scope";
import type { LearningProfileState } from "./learning-profile";
import { readLearningProfile } from "./learning-profile-api";

export function useLearningProfile(scope: LearningScope, enabled: boolean): LearningProfileState {
  const query = useQuery({
    queryKey: [...learningScopeKey(scope), "profile"],
    enabled,
    retry: false,
    gcTime: 0,
    queryFn: ({ signal }) => readForLearner(scope.userId, signal, ({ signal }) => readLearningProfile(scope, signal)),
  });
  if (!enabled) return { status: "unavailable" };
  if (query.isPending) return { status: "loading" };
  if (query.isError) return { status: "failed", retry: () => void query.refetch() };
  return query.data;
}
