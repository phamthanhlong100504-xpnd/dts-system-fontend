import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchLearnerProfile,
  fetchWeakestSimulationPlaylist,
  MP4_BANK,
  fetchDueReviews,
  fetchAdaptiveRecommendations,
  createStudyPlan,
} from "./learning-intelligence-service";

export const learningIntelligenceKeys = {
  all: ["learning-intelligence"] as const,
  profile: (licenseClass: string) => [...learningIntelligenceKeys.all, "profile", licenseClass] as const,
  simPlaylist: (userId: string, licenseClass: string, limit: number) =>
    [...learningIntelligenceKeys.all, "sim-playlist", userId, licenseClass, MP4_BANK, limit] as const,
  dueReviews: (licenseClass: string) => [...learningIntelligenceKeys.all, "due-reviews", licenseClass] as const,
  recommendations: (licenseClass: string, limit: number) =>
    [...learningIntelligenceKeys.all, "recommendations", licenseClass, limit] as const,
};

export function useLearnerProfile(licenseClass = "B2") {
  return useQuery({
    queryKey: learningIntelligenceKeys.profile(licenseClass),
    queryFn: () => fetchLearnerProfile(licenseClass),
    staleTime: 60 * 1000,
    retry: 1,
  });
}

export function useWeakestSimulationPlaylist(userId: string, licenseClass: string, enabled: boolean, limit = 10) {
  return useQuery({
    queryKey: learningIntelligenceKeys.simPlaylist(userId, licenseClass, limit),
    enabled,
    queryFn: () => fetchWeakestSimulationPlaylist(userId, licenseClass, limit),
    staleTime: 60 * 1000,
    retry: 1,
  });
}

export function useDueReviews(licenseClass = "B2") {
  return useQuery({
    queryKey: learningIntelligenceKeys.dueReviews(licenseClass),
    queryFn: () => fetchDueReviews(licenseClass),
    staleTime: 60 * 1000,
    retry: 1,
  });
}

export function useAdaptiveRecommendations(licenseClass = "B2", limit = 5) {
  return useQuery({
    queryKey: learningIntelligenceKeys.recommendations(licenseClass, limit),
    queryFn: () => fetchAdaptiveRecommendations(licenseClass, limit),
    staleTime: 60 * 1000,
    retry: 1,
  });
}

export function useCreateStudyPlan() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      licenseClass,
      targetQuestionCount,
    }: {
      licenseClass: string;
      targetQuestionCount?: number;
    }) => createStudyPlan(licenseClass, targetQuestionCount),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: learningIntelligenceKeys.all });
    },
  });
}
