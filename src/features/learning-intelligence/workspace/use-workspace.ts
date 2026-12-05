"use client";

import { useQuery } from "@tanstack/react-query";
import { fetchMe } from "@/features/auth/auth-service";
import { getLicenseCatalog } from "@/features/license/license-service";
import { useAuthStore } from "@/stores/auth-store";
import {
  learningScopeKey,
  learningWorkspaceKey,
  normalizeLearningLicense,
  type LearningScope,
} from "./workspace-scope";

export async function readForLearner<T>(
  userId: string,
  signal: AbortSignal,
  read: (options: { signal: AbortSignal }) => Promise<T>,
) {
  const auth = useAuthStore.getState();
  signal.throwIfAborted();
  if (!auth.accessToken || auth.user?.id !== userId) {
    throw new Error("The signed-in learner changed.");
  }

  const controller = new AbortController();
  const abort = () => controller.abort();
  const unsubscribe = useAuthStore.subscribe((state) => {
    if (
      !state.accessToken ||
      state.user?.id !== userId ||
      state.user.selectedLicenseClass !== auth.user?.selectedLicenseClass
    ) abort();
  });
  signal.addEventListener("abort", abort, { once: true });

  try {
    const data = await read({ signal: controller.signal });
    controller.signal.throwIfAborted();
    return data;
  } finally {
    signal.removeEventListener("abort", abort);
    unsubscribe();
  }
}

export function useWorkspaceIdentity(userId: string, enabled: boolean) {
  return useQuery({
    queryKey: [...learningWorkspaceKey, "identity", userId],
    enabled,
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      const profile = await readForLearner(userId, signal, fetchMe);
      if (profile.id !== userId) {
        throw new Error("The signed-in learner changed.");
      }
      if (profile.selectedLicenseClass === undefined) {
        throw new Error("The learner profile is missing its selected license.");
      }
      return normalizeLearningLicense(profile.selectedLicenseClass);
    },
  });
}

export function useWorkspaceLicense(scope: LearningScope) {
  return useQuery({
    queryKey: [...learningScopeKey(scope), "license-catalog"],
    gcTime: 0,
    retry: false,
    queryFn: async ({ signal }) => {
      const catalog = await readForLearner(scope.userId, signal, getLicenseCatalog);
      const license = catalog.find(
        (entry) => normalizeLearningLicense(entry.code) === scope.licenseClass,
      );
      return license ?? null;
    },
  });
}
