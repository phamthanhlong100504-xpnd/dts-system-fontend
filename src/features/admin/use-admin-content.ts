"use client";
import { useAuthStore } from "@/stores/auth-store";
import { useAdminMutation } from "./foundation/use-admin-mutation";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createQuestionApi,
  updateQuestionApi,
  deleteQuestionApi,
  reviseQuestionApi,
  publishQuestionApi,
  archiveQuestionApi,
  triggerKafkaBackfillApi,
  fetchBankVersionsApi,
  importBulkQuestionsApi,
  activateBankVersionApi,
  deleteBankVersionApi,
  fetchAdminQuestions,
  fetchAdminQuestionDetail,
  CreateQuestionPayload,
  UpdateQuestionPayload,
  type ReviseQuestionPayload,
  type BulkQuestionImportPayload,
} from "./admin-content-service";
import {
  fetchAdminChapters,
  createChapterApi,
  deleteChapterApi,
  updateChapterApi,
  publishChapterApi,
  archiveChapterApi,
  fetchAdminChapterDetail,
  addQuestionBlockApi,
  deleteQuestionBlockApi,
  reorderQuestionBlocksApi,
} from "./admin-chapters-service";

/* ==================== QUESTIONS ==================== */
export function useAdminQuestions() {
  const actorId = useAuthStore(state => state.user?.id);
  return useQuery({
    queryKey: ["admin", "questions", actorId],
    queryFn: fetchAdminQuestions,
    staleTime: 30_000,
    enabled: typeof window !== "undefined",
  });
}

export function useAdminQuestionDetail(rawId: string | null) {
  return useQuery({
    queryKey: ["admin", "question", rawId],
    queryFn: () => fetchAdminQuestionDetail(rawId!),
    enabled: !!rawId,
    staleTime: 0, // Always fetch latest to get options
  });
}

export function useCreateQuestion() {
  const queryClient = useQueryClient();
  return useAdminMutation("questions", "create", {
    mutationFn: (payload: CreateQuestionPayload) => createQuestionApi(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "questions"] });
    },
  });
}

export function useUpdateQuestion() {
  const queryClient = useQueryClient();
  return useAdminMutation("questions", "update", {
    mutationFn: (payload: UpdateQuestionPayload) => updateQuestionApi(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "questions"] });
    },
  });
}

export function useDeleteQuestion() {
  const queryClient = useQueryClient();
  return useAdminMutation("questions", "delete", {
    mutationFn: (id: string) => deleteQuestionApi(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "questions"] });
    },
  });
}

export function usePublishQuestion() {
  const queryClient = useQueryClient();
  return useAdminMutation("questions", "update", {
    mutationFn: (id: string) => publishQuestionApi(id),
    onSuccess: async (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "questions"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "question", id] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank-page"] });
    },
  });
}

export function useArchiveQuestion() {
  const queryClient = useQueryClient();
  return useAdminMutation("questions", "update", {
    mutationFn: (id: string) => archiveQuestionApi(id),
    onSuccess: async (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "questions"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "question", id] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank-page"] });
    },
  });
}

export function useReviseQuestion() {
  const queryClient = useQueryClient();
  return useAdminMutation("questions", "update", {
    mutationFn: ({ id, payload }: { id: string; payload?: ReviseQuestionPayload }) =>
      reviseQuestionApi(id, payload),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "questions"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank-page"] });
    },
  });
}

export function useKafkaBackfill() {
  return useAdminMutation("questions", "update", {
    mutationFn: () => triggerKafkaBackfillApi(),
  });
}

export function useBankVersions(enabled = true) {
  const actorId = useAuthStore((state) => state.user?.id);
  return useQuery({
    queryKey: ["admin", "bank-versions", actorId],
    queryFn: fetchBankVersionsApi,
    staleTime: 15_000,
    enabled: typeof window !== "undefined" && enabled,
  });
}

export function useBulkImportQuestions() {
  const queryClient = useQueryClient();
  return useAdminMutation("questions", "create", {
    mutationFn: (payload: BulkQuestionImportPayload) => importBulkQuestionsApi(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "questions"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "bank-versions"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank-page"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "chapters"] });
      await queryClient.invalidateQueries({ queryKey: ["license", "catalog"] });
    },
  });
}

export function useActivateBankVersion() {
  const queryClient = useQueryClient();
  return useAdminMutation("questions", "update", {
    mutationFn: (bankVersion: string) => activateBankVersionApi(bankVersion),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "bank-versions"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank-page"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "chapters"] });
      await queryClient.invalidateQueries({ queryKey: ["license", "catalog"] });
    },
  });
}

export function useDeleteBankVersion() {
  const queryClient = useQueryClient();
  return useAdminMutation("questions", "delete", {
    mutationFn: (bankVersion: string) => deleteBankVersionApi(bankVersion),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin", "bank-versions"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank-page"] });
      await queryClient.invalidateQueries({ queryKey: ["admin", "chapters"] });
      await queryClient.invalidateQueries({ queryKey: ["license", "catalog"] });
    },
  });
}

/* ==================== CHAPTERS ==================== */
export function useAdminChapters() {
  const actorId = useAuthStore(state => state.user?.id);
  return useQuery({
    queryKey: ["admin", "chapters", actorId],
    queryFn: fetchAdminChapters,
    staleTime: 30_000,
    enabled: typeof window !== "undefined",
  });
}

export function useCreateChapter() {
  const queryClient = useQueryClient();
  return useAdminMutation("chapters", "create", {
    mutationFn: (payload: { title: string; status?: "DRAFT" | "PUBLISHED"; description?: string }) =>
      createChapterApi(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "chapters"] });
    },
  });
}

export function useUpdateChapter(id: string) {
  const queryClient = useQueryClient();
  return useAdminMutation("chapters", "update", {
    mutationFn: (payload: Parameters<typeof updateChapterApi>[1]) =>
      updateChapterApi(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "chapters"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "chapter-detail", id] });
    },
  });
}

export function useDeleteChapter() {
  const queryClient = useQueryClient();
  return useAdminMutation("chapters", "delete", {
    mutationFn: (id: string) => deleteChapterApi(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "chapters"] });
    },
  });
}

export function usePublishChapter(id: string) {
  const queryClient = useQueryClient();
  return useAdminMutation("chapters", "update", {
    mutationFn: () => publishChapterApi(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "chapters"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "chapter-detail", id] });
    },
  });
}

export function useArchiveChapter(id: string) {
  const queryClient = useQueryClient();
  return useAdminMutation("chapters", "update", {
    mutationFn: () => archiveChapterApi(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "chapters"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "chapter-detail", id] });
    },
  });
}

export function useAdminChapterDetail(chapterId: string | null) {
  const actorId = useAuthStore(state => state.user?.id);
  return useQuery({
    queryKey: ["admin", "chapter-detail", chapterId, actorId],
    queryFn: () => chapterId ? fetchAdminChapterDetail(chapterId) : null,
    enabled: !!chapterId,
  });
}

/* ==================== CHAPTER QUESTION BLOCKS ==================== */

export function useAddQuestionBlock(chapterId: string) {
  const queryClient = useQueryClient();
  return useAdminMutation("chapters", "update", {
    mutationFn: (payload: { questionId: string; title: string; status?: string }) => addQuestionBlockApi(chapterId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "chapter-detail", chapterId] });
    },
  });
}

export function useDeleteQuestionBlock(chapterId: string) {
  const queryClient = useQueryClient();
  return useAdminMutation("chapters", "update", {
    mutationFn: (blockId: string) => deleteQuestionBlockApi(chapterId, blockId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "chapter-detail", chapterId] });
    },
  });
}

export function useReorderQuestionBlocks(chapterId: string) {
  const queryClient = useQueryClient();
  return useAdminMutation("chapters", "update", {
    mutationFn: (payload: { items: { id: string; sortOrder: number }[]; expectedFingerprint: string }) => reorderQuestionBlocksApi(chapterId, payload.items, payload.expectedFingerprint),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "chapter-detail", chapterId] });
    },
  });
}
