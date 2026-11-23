import { contentBuilderApi } from "@/lib/api";
import type { MemoryTipListResult } from "@/features/practice/memory-tip-types";

export async function getMemoryTips(): Promise<MemoryTipListResult> {
  const data = await contentBuilderApi.get<any>("/v1/memory-tips", {
    params: {
      bankVersion: "dts-2026-600-v1",
    },
  });

  const rawList = Array.isArray(data?.items)
    ? data.items
    : Array.isArray(data?.content)
    ? data.content
    : [];

  const items = rawList.map((tip: any) => ({
    id: tip.id,
    sourceTipId: tip.sourceTipId ?? tip.sourceId ?? 0,
    sortOrder: tip.sortOrder ?? 0,
    title: tip.title || "",
    quickRule: tip.quickRule || "",
    explanation: tip.explanation || "",
  }));

  return {
    bankVersion: data?.bankVersion || "dts-2026-600-v1",
    items,
    totalElements:
      typeof data?.totalElements === "number"
        ? data.totalElements
        : items.length,
  };
}
