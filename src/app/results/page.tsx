"use client";

import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { RequireAuth } from "@/components/require-auth";
import { HistoryContent } from "@/features/history/components/history-content";
import { resolveHistoryResultPath } from "@/features/history/history-navigation";
import type { HistoryListItem } from "@/features/history/history-types";
import { getHistoryDetail } from "@/features/result/result-service";
import { ResultAnalyticsContent } from "@/features/result-analytics/components/result-analytics-content";
import { PerformancePage } from "@/features/simulation-performance/components/performance-page";
import { SimulationHistoryContent } from "@/features/simulation-performance/components/simulation-history";
import { useLearningModule } from "@/features/simulation-performance/use-learning-module";
import { resultsSegmentButton, resultsSegmentGroup } from "@/features/result-analytics/components/results-controls";
import { usePerformanceContext } from "@/features/simulation-performance/use-performance";
import { useLicenseHasHydrated, useLicenseStore } from "@/stores/license-store";

type ResultsTab = "overview" | "history";

export default function ResultsPage() {
  return (
    <RequireAuth>
      <Suspense fallback={null}>
        <ResultsPageContent />
      </Suspense>
    </RequireAuth>
  );
}

function ResultsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const licenseHydrated = useLicenseHasHydrated();
  const selectedLicense = useLicenseStore((state) => state.selectedLicense);

  const rawTab = searchParams.get("tab");
  const activeTab: ResultsTab = rawTab === "history" ? "history" : "overview";

  useEffect(() => {
    if (licenseHydrated && !selectedLicense) router.replace("/");
  }, [licenseHydrated, selectedLicense, router]);

  if (!licenseHydrated || !selectedLicense) return null;

  function switchTab(next: ResultsTab) {
    if (next === activeTab) return;
    router.replace(next === "history" ? "/results?tab=history" : "/results");
  }

  const headerActions = (
    <div role="group" aria-label="Chế độ xem kết quả" className={resultsSegmentGroup}>
      <button type="button" aria-pressed={activeTab === "overview"}
        className={resultsSegmentButton} onClick={() => switchTab("overview")}>
        Tổng quan &amp; Thống kê
      </button>
      <button type="button" aria-pressed={activeTab === "history"}
        className={resultsSegmentButton} onClick={() => switchTab("history")}>
        Lịch sử làm bài
      </button>
    </div>
  );

  return (
    <main className="min-h-[calc(100vh-122px)] bg-[#f7f6fb] text-[#101828]">
      {activeTab === "overview" ? (
        <PerformancePage kind="analytics" licenseClass={selectedLicense} headerActions={headerActions}>
          <ResultAnalyticsContent
            licenseClass={selectedLicense}
            onOpenHistory={() => switchTab("history")}
            headerActions={headerActions}
          />
        </PerformancePage>
      ) : (
        <UnifiedHistoryPanel licenseClass={selectedLicense} headerActions={headerActions} />
      )}
    </main>
  );
}

function UnifiedHistoryPanel({ licenseClass, headerActions }: { licenseClass: string; headerActions: ReactNode }) {
  const router = useRouter();
  const context = usePerformanceContext(licenseClass);
  const simulationEnabled = context.license?.simulationEnabled === true;
  const historyModule = useLearningModule(licenseClass, simulationEnabled);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const resolvingRef = useRef(false);

  async function handleViewResult(item: HistoryListItem) {
    if (resolvingRef.current || !resolveHistoryResultPath(item)) return;
    resolvingRef.current = true;
    setResolvingId(item.resultId);
    try {
      const detail = await getHistoryDetail(item.resultId);
      if (detail.id !== item.resultId || detail.targetType !== "EXAM") {
        throw new Error("Dữ liệu kết quả không khớp.");
      }
      const path = resolveHistoryResultPath(detail);
      if (!path) throw new Error("Kết quả này hiện chưa thể xem.");
      router.push(path);
    } catch {
      toast.error("Không mở được kết quả lúc này. Vui lòng thử lại.");
    } finally {
      resolvingRef.current = false;
      setResolvingId(null);
    }
  }

  if (context.isLoading) {
    return <div className="mx-auto grid max-w-[1320px] gap-4 px-6 pt-8">
      {headerActions}
      <p role="status">Đang tải thông tin hạng bằng…</p>
    </div>;
  }
  const showingSimulation = simulationEnabled && historyModule === "simulation";
  if (!context.license || (showingSimulation && (!context.mode || !context.scope.userId))) {
    return (
      <div className="mx-auto grid max-w-[1320px] gap-4 px-6 pt-8">
        {headerActions}
        <p role="alert">{context.error ?? "Chưa tải được dữ liệu lịch sử."}</p>
        <button type="button" onClick={() => void context.refetch()} className="justify-self-start font-semibold text-[#0758d9]">
          Thử lại
        </button>
      </div>
    );
  }
  if (showingSimulation) {
    return (
      <SimulationHistoryContent
        key={`${context.scope.userId}:${licenseClass}:${context.scope.policyVersion}:sim`}
        scope={context.scope}
        headerActions={headerActions}
      />
    );
  }
  return (
    <HistoryContent
      key={`${licenseClass}:theory`}
      licenseClass={licenseClass}
      onViewResult={handleViewResult}
      resolvingId={resolvingId}
      headerActions={headerActions}
    />
  );
}
