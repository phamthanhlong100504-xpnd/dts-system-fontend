"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { HistoryTable } from "./history-table";
import { resultsContainer } from "@/features/result-analytics/components/results-controls";
import { HistoryToolbar } from "./history-toolbar";
import type {
  HistoryListItem, HistoryPeriodFilter, HistoryResultFilter, HistoryTypeFilter,
} from "../history-types";
import { historyDateBounds, type HistoryDateRange } from "../history-date-range";
import { useHistoryList } from "../use-history";

interface HistoryContentProps {
  licenseClass: string;
  onViewResult: (item: HistoryListItem) => void;
  resolvingId?: string | null;
  headerActions?: ReactNode;
}
const PAGE_SIZE = 7;

const SCREEN13_RUNTIME_FIXTURE = /^DTS\s+Screen13\s+runtime(?:\s+[a-z0-9_-]+)*$/i;

function isScreen13RuntimeFixture(item: HistoryListItem, titles: Record<string, string>): boolean {
  const title = (titles[item.targetId] ?? item.title ?? "").trim();
  return SCREEN13_RUNTIME_FIXTURE.test(title);
}

function periodRange(period: HistoryPeriodFilter): { from?: string; to?: string } {
  if (period === "ALL") return {};
  const days = period === "LAST_7_DAYS" ? 7 : period === "LAST_90_DAYS" ? 90 : 30;
  const now = Date.now();
  return {
    from: new Date(now - days * 24 * 60 * 60 * 1000).toISOString(),
    to: new Date(now).toISOString(),
  };
}

export function HistoryContent({ licenseClass, onViewResult, resolvingId, headerActions }: HistoryContentProps) {
  const [activityType, setActivityType] = useState<HistoryTypeFilter>("ALL");
  const [result, setResult] = useState<HistoryResultFilter>("ALL");
  const [period, setPeriod] = useState<HistoryPeriodFilter>("LAST_30_DAYS");
  const [range, setRange] = useState(() => periodRange("LAST_30_DAYS"));
  const [custom, setCustom] = useState<HistoryDateRange | null>(null);
  const [page, setPage] = useState(0);
  const titleOverrides = useMemo<Record<string, string>>(() => ({}), []);

  // Quay lại tab: cập nhật mốc thời gian, để thấy kết quả mới do Kafka đồng bộ.
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && !custom && period !== "ALL") {
        setPage(0);
        setRange(periodRange(period));
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [period, custom]);

  const bounds = custom ? historyDateBounds(custom) : range;
  const { data, isLoading, isError, refetch } = useHistoryList({
    licenseClass, activityType, result, period,
    from: bounds.from, to: bounds.to, page, size: PAGE_SIZE,
  });

  const visibleItems = useMemo(
    () => (data?.items ?? []).filter((item) => !isScreen13RuntimeFixture(item, titleOverrides)),
    [data?.items, titleOverrides],
  );
  const displayTotal = data?.totalPages === 1 ? visibleItems.length : (data?.total ?? 0);

  function updatePeriod(next: HistoryPeriodFilter) {
    setCustom(null);
    setPeriod(next);
    setRange(periodRange(next));
    setPage(0);
  }
  function refresh() {
    setPage(0);
    if (custom || period === "ALL") {
      if (page === 0) void refetch();
    } else {
      // Cặp from/to mới khiến query lấy cả kết quả được đồng bộ sau lần mở trang.
      setRange(periodRange(period));
    }
  }

  return (
    <div className={`${resultsContainer} pb-12 text-[#0f172a]`}>
      <HistoryToolbar
        headerActions={headerActions}
        customRange={custom}
        onCustomRange={(value) => { setCustom(value); setPage(0); }}
        total={displayTotal}
        activityType={activityType}
        result={result}
        period={period}
        onActivityTypeChange={(value) => { setActivityType(value); setPage(0); }}
        onResultChange={(value) => { setResult(value); setPage(0); }}
        onPeriodChange={updatePeriod}
        onRefresh={refresh}
        isRefreshing={isLoading}
      />
      <HistoryTable
        items={visibleItems}
        page={data?.page ?? page}
        size={data?.size ?? PAGE_SIZE}
        total={displayTotal}
        totalPages={data?.totalPages ?? 0}
        isLoading={isLoading}
        isError={isError}
        resolvingId={resolvingId}
        titleOverrides={titleOverrides}
        onPageChange={(next) => {
          if (next < 0 || (data && next >= data.totalPages)) return;
          setPage(next);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onRetry={() => { void refetch(); }}
        onViewResult={onViewResult}
      />
    </div>
  );
}
