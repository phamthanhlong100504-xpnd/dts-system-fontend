import { contentBuilderApi } from "@/lib/api";
import {
  getTrafficSignGroupCode,
  type TrafficSign,
  type TrafficSignGroupCode,
  type TrafficSignListParams,
  type TrafficSignListResult,
} from "@/features/practice/traffic-sign-types";

interface TrafficSignApiItem {
  id: string;
  bankVersion?: string;
  code: string;
  name: string;
  groupCode?: TrafficSignGroupCode;
  category?: TrafficSignGroupCode;
  groupName?: string;
  categoryName?: string;
  mediaFileId?: string | null;
  sortOrder?: number;
  sourceId?: number;
  meaning?: string;
  memoryTip?: string | null;
  quickTip?: string | null;
}

interface TrafficSignApiPage {
  items?: TrafficSignApiItem[];
  content?: TrafficSignApiItem[];
  bankVersion?: string;
  totalElements?: number;
  pageNumber?: number;
  page?: number;
  pageSize?: number;
  size?: number;
  totalPages?: number;
  groups?: TrafficSignListResult["groups"];
}

function mapTrafficSign(item: TrafficSignApiItem): TrafficSign {
  return {
    id: item.id,
    bankVersion: item.bankVersion || "dts-traffic-signs-v1",
    code: item.code,
    name: item.name,
    groupCode: item.groupCode || item.category || "cam",
    groupName: item.groupName || item.categoryName || "",
    mediaFileId: item.mediaFileId ?? "",
    sortOrder: item.sortOrder ?? item.sourceId ?? 0,
    meaning: item.meaning || "",
    memoryTip: item.memoryTip ?? item.quickTip ?? null,
  };
}

export async function getTrafficSigns({
  category,
  search,
  page = 0,
  size = 20,
}: TrafficSignListParams): Promise<TrafficSignListResult> {
  const groupCode = getTrafficSignGroupCode(category);
  const data = await contentBuilderApi.get<TrafficSignApiPage>("/v1/traffic-signs", {
    params: {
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

  const items: TrafficSign[] = rawList.map(mapTrafficSign);

  return {
    bankVersion: data?.bankVersion || items[0]?.bankVersion || "dts-traffic-signs-v1",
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
    groups: data?.groups ?? [],
  };
}

export async function getTrafficSignById(id: string): Promise<TrafficSign> {
  const item = await contentBuilderApi.get<TrafficSignApiItem>(
    `/v1/traffic-signs/${encodeURIComponent(id)}`
  );
  return mapTrafficSign(item);
}
