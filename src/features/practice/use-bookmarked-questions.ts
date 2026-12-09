"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import {
  getBookmarkedQuestionsOverview,
  getHydratedBookmarkedQuestions,
} from "@/features/practice/bookmarked-questions-service";
import { setChapterBookmark } from "@/features/practice/chapter-learning-service";
import { chapterSessionKeys } from "@/features/practice/use-chapter-session";

export const bookmarkedQuestionsKeys = {
  all: ["practice", "bookmarked-questions"] as const,
  overview: (licenseClass: string) =>
    [...bookmarkedQuestionsKeys.all, "overview", licenseClass] as const,
  list: (licenseClass: string) =>
    [...bookmarkedQuestionsKeys.all, "list", licenseClass] as const,
};

function normalizeLicense(licenseClass?: string) {
  return licenseClass?.trim().toUpperCase() ?? "";
}

export function useBookmarkedQuestionsOverview(licenseClass?: string) {
  const normalizedLicense = normalizeLicense(licenseClass);
  return useQuery({
    queryKey: bookmarkedQuestionsKeys.overview(normalizedLicense),
    queryFn: () => getBookmarkedQuestionsOverview(normalizedLicense),
    enabled: Boolean(normalizedLicense),
    staleTime: 0,
    refetchOnMount: "always",
  });
}

export function useBookmarkedQuestions(licenseClass?: string) {
  const normalizedLicense = normalizeLicense(licenseClass);
  return useQuery({
    queryKey: bookmarkedQuestionsKeys.list(normalizedLicense),
    queryFn: () => getHydratedBookmarkedQuestions(normalizedLicense),
    enabled: Boolean(normalizedLicense),
    staleTime: 0,
    refetchOnMount: "always",
  });
}

export function useToggleBookmarkedQuestion(licenseClass?: string) {
  const queryClient = useQueryClient();
  const normalizedLicense = normalizeLicense(licenseClass);

  return useMutation({
    mutationFn: ({
      chapterId,
      questionId,
      bookmarked,
    }: {
      chapterId: number;
      questionId: number;
      bookmarked: boolean;
    }) =>
      setChapterBookmark({
        chapterId,
        questionId,
        licenseClass: normalizedLicense,
        bookmarked,
      }),
    onSuccess: (_res, variables) => {
      void queryClient.invalidateQueries({
        queryKey: bookmarkedQuestionsKeys.all,
      });
      void queryClient.invalidateQueries({
        queryKey: chapterSessionKeys.bookmarks(
          normalizedLicense,
          variables.chapterId
        ),
      });
    },
    onError: () => {
      toast.error("Không thể cập nhật trạng thái đánh dấu. Vui lòng thử lại.");
    },
  });
}
