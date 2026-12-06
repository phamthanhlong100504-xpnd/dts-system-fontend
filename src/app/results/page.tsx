"use client";

import { Suspense, useEffect, useRef, useState } from "react";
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
import { usePerformanceContext } from "@/features/simulation-performance/use-performance";
import { useLicenseHasHydrated, useLicenseStore } from "@/stores/license-store";

type ResultsTab = "overview" | "history";
type HistoryModule = "theory" | "simulation";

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

  return (
    <main className="min-h-[calc(100vh-122px)] bg-[#f7f6fb] text-[#101828]">
      <div className="mx-auto w-full max-w-[1320px] px-6 pt-6">
        <div
          role="tablist"
          aria-label="Chế độ xem kết quả"
          className="inline-flex rounded-xl border border-[#dce2ee] bg-white p-1 shadow-2xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "overview"}
            onClick={() => switchTab("overview")}
            className={`rounded-lg px-4 py-2 text-[14px] font-semibold transition-colors cursor-pointer ${
              activeTab === "overview"
                ? "bg-[#0758d9] text-white"
                : "text-[#344054] hover:bg-[#f1f5f9]"
            }`}
          >
            Tổng quan &amp; Thống kê
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "history"}
            onClick={() => switchTab("history")}
            className={`rounded-lg px-4 py-2 text-[14px] font-semibold transition-colors cursor-pointer ${
              activeTab === "history"
                ? "bg-[#0758d9] text-white"
                : "text-[#344054] hover:bg-[#f1f5f9]"
            }`}
          >
            Lịch sử làm bài
          </button>
        </div>
      </div>

      {activeTab === "overview" ? (
        <PerformancePage kind="analytics" licenseClass={selectedLicense}>
          <ResultAnalyticsContent
            licenseClass={selectedLicense}
            onOpenHistory={() => switchTab("history")}
          />
        </PerformancePage>
      ) : (
        <UnifiedHistoryPanel licenseClass={selectedLicense} />
      )}
    </main>
  );
}

function UnifiedHistoryPanel({ licenseClass }: { licenseClass: string }) {
  const router = useRouter();
  const context = usePerformanceContext(licenseClass);
  const simulationEnabled = context.license?.simulationEnabled === true;
  const [historyModule, setHistoryModule] = useState<HistoryModule>("theory");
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

  return (
    <div>
      {simulationEnabled && (
        <div className="mx-auto w-full max-w-[1320px] px-6 pt-4">
          <div className="inline-flex rounded-lg border border-[#dce2ee] bg-white p-1">
            <button
              type="button"
              aria-pressed={historyModule === "theory"}
              onClick={() => setHistoryModule("theory")}
              className={`rounded-md px-3.5 py-1.5 text-[13.5px] font-semibold transition-colors cursor-pointer ${
                historyModule === "theory"
                  ? "bg-[#eef2ff] text-[#0758d9]"
                  : "text-[#475467] hover:text-[#101828]"
              }`}
            >
              Lý thuyết
            </button>
            <button
              type="button"
              aria-pressed={historyModule === "simulation"}
              onClick={() => setHistoryModule("simulation")}
              className={`rounded-md px-3.5 py-1.5 text-[13.5px] font-semibold transition-colors cursor-pointer ${
                historyModule === "simulation"
                  ? "bg-[#eef2ff] text-[#0758d9]"
                  : "text-[#475467] hover:text-[#101828]"
              }`}
            >
              Mô phỏng
            </button>
          </div>
        </div>
      )}

      {simulationEnabled && historyModule === "simulation" && context.scope ? (
        <SimulationHistoryContent
          key={`${context.scope.userId}:${licenseClass}:sim`}
          scope={context.scope}
        />
      ) : (
        <HistoryContent
          key={`${licenseClass}:theory`}
          licenseClass={licenseClass}
          onViewResult={handleViewResult}
          resolvingId={resolvingId}
        />
      )}
    </div>
  );
}
