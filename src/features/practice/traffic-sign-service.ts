import { contentBuilderApi } from "@/lib/api";
import {
  getTrafficSignGroupCode,
  type TrafficSign,
  type TrafficSignListParams,
  type TrafficSignListResult,
} from "@/features/practice/traffic-sign-types";

export async function getTrafficSigns({
  category,
  search,
  page = 0,
  size = 20,
}: TrafficSignListParams): Promise<TrafficSignListResult> {
  const groupCode = getTrafficSignGroupCode(category);
  const data = await contentBuilderApi.get<any>("/v1/traffic-signs", {
    params: {
      bankVersion: "dts-traffic-signs-v1",
      category: groupCode,
      group: groupCode,
      keyword: search?.trim() || undefined,
      q: search?.trim() || undefined,
      page,
      size,
    },
  });

  const rawList = Array.isArray(data?.items)
    ? data.items
    : Array.isArray(data?.content)
    ? data.content
    : [];

  const items: TrafficSign[] = rawList.map((item: any) => ({
    id: item.id,
    bankVersion: item.bankVersion || "dts-traffic-signs-v1",
    code: item.code,
    name: item.name,
    groupCode: item.groupCode || item.category,
    groupName: item.groupName || item.categoryName,
    mediaFileId: item.mediaFileId,
    sortOrder: item.sortOrder ?? item.sourceId ?? 0,
    meaning: item.meaning || "",
    memoryTip: item.memoryTip ?? item.quickTip ?? null,
  }));

  return {
    bankVersion: data?.bankVersion || "dts-traffic-signs-v1",
    items,
    totalElements:
      typeof data?.totalElements === "number"
        ? data.totalElements
        : items.length,
    page:
      typeof data?.pageNumber === "number"
        ? data.pageNumber
        : (data?.page ?? page),
    size:
      typeof data?.pageSize === "number"
        ? data.pageSize
        : (data?.size ?? size),
    totalPages:
      typeof data?.totalPages === "number"
        ? data.totalPages
        : Math.ceil(items.length / size),
    groups: data?.groups,
  };
}

export async function getTrafficSignById(id: string): Promise<TrafficSign> {
  const item = await contentBuilderApi.get<any>(
    `/v1/traffic-signs/${encodeURIComponent(id)}`
  );
  return {
    id: item.id,
    bankVersion: item.bankVersion || "dts-traffic-signs-v1",
    code: item.code,
    name: item.name,
    groupCode: item.groupCode || item.category,
    groupName: item.groupName || item.categoryName,
    mediaFileId: item.mediaFileId,
    sortOrder: item.sortOrder ?? item.sourceId ?? 0,
    meaning: item.meaning || "",
    memoryTip: item.memoryTip ?? item.quickTip ?? null,
  };
}
