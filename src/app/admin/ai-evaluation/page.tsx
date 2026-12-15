"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Activity, CheckCircle2, Play, RefreshCw, XCircle } from "lucide-react";
import { RequireAdmin } from "@/components/require-admin";
import { AdminPageHeader } from "@/features/admin/foundation/components/admin-page-header";
import {
  fetchAdminRagEvaluations,
  runAdminRagEvaluation,
  type EvalRunSummary,
} from "@/features/admin/ai-usage/ai-usage-service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function pct(value?: number | null): string {
  if (value === null || value === undefined) return "—";
  return `${Math.round(value * 1000) / 10}%`;
}

function AdminAiEvaluationContent() {
  const queryClient = useQueryClient();
  const [selectedRun, setSelectedRun] = useState<EvalRunSummary | null>(null);

  const runsQuery = useQuery({
    queryKey: ["admin", "ai-evaluation", "runs"],
    queryFn: fetchAdminRagEvaluations,
  });

  const evalMutation = useMutation({
    mutationFn: ({ mode, maxCases }: { mode: "RETRIEVAL_ONLY" | "FULL_E2E"; maxCases?: number }) =>
      runAdminRagEvaluation(mode, maxCases),
    onSuccess: (summary) => {
      setSelectedRun(summary);
      queryClient.invalidateQueries({ queryKey: ["admin", "ai-evaluation", "runs"] });
      toast.success(`Đã chạy xong bộ đánh giá (${summary.passedCases}/${summary.totalCases} đạt).`);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Chạy đánh giá thất bại."),
  });

  const runs = runsQuery.data ?? [];
  const activeRun = selectedRun ?? runs[0] ?? null;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Đánh giá tự động hệ thống RAG"
        description="Đo lường Hit@K, Mean Reciprocal Rank (MRR), độ chính xác Guardrail 2 tầng và kiểm chứng trích dẫn trên bộ câu hỏi chuẩn."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => runsQuery.refetch()}
              disabled={runsQuery.isFetching}
              className="gap-1.5"
            >
              <RefreshCw className="h-4 w-4" />
              Làm mới
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={evalMutation.isPending}
              onClick={() => evalMutation.mutate({ mode: "RETRIEVAL_ONLY" })}
              className="gap-1.5"
            >
              <Play className="h-4 w-4" />
              Chạy Retrieval + Guardrail (13 câu)
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={evalMutation.isPending}
              onClick={() => evalMutation.mutate({ mode: "FULL_E2E", maxCases: 6 })}
              className="gap-1.5"
            >
              <Activity className="h-4 w-4" />
              Chạy Full E2E (6 câu mẫu)
            </Button>
          </div>
        }
      />

      {activeRun && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-2xl border bg-card p-4 shadow-xs">
              <div className="text-xs font-semibold uppercase text-muted-foreground">Hit@K (Truy xuất)</div>
              <div className="mt-1.5 text-2xl font-bold text-foreground">{pct(activeRun.hitRateAtK)}</div>
              <div className="text-xs text-muted-foreground">Chế độ: {activeRun.mode}</div>
            </div>
            <div className="rounded-2xl border bg-card p-4 shadow-xs">
              <div className="text-xs font-semibold uppercase text-muted-foreground">MRR</div>
              <div className="mt-1.5 text-2xl font-bold text-foreground">{activeRun.meanReciprocalRank}</div>
              <div className="text-xs text-muted-foreground">Thứ hạng đúng đầu tiên</div>
            </div>
            <div className="rounded-2xl border bg-card p-4 shadow-xs">
              <div className="text-xs font-semibold uppercase text-muted-foreground">Guardrail Accuracy</div>
              <div className="mt-1.5 text-2xl font-bold text-foreground">{pct(activeRun.guardrailAccuracy)}</div>
              <div className="text-xs text-muted-foreground">Đạt {activeRun.passedCases}/{activeRun.totalCases} test</div>
            </div>
            <div className="rounded-2xl border bg-card p-4 shadow-xs">
              <div className="text-xs font-semibold uppercase text-muted-foreground">Citation Valid Rate</div>
              <div className="mt-1.5 text-2xl font-bold text-foreground">{pct(activeRun.citationValidRate)}</div>
              <div className="text-xs text-muted-foreground">Fallback: {pct(activeRun.fallbackRate)}</div>
            </div>
            <div className="rounded-2xl border bg-card p-4 shadow-xs">
              <div className="text-xs font-semibold uppercase text-muted-foreground">Độ trễ TB</div>
              <div className="mt-1.5 text-2xl font-bold text-foreground">{activeRun.avgLatencyMs} ms</div>
              <div className="text-xs text-muted-foreground">Mỗi truy vấn kiểm thử</div>
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
            <div className="border-b px-5 py-3 text-sm font-medium">
              Chi tiết từng kịch bản ({activeRun.cases.length} câu)
            </div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[100px]">Mã</TableHead>
                  <TableHead>Câu hỏi & Nguồn truy xuất</TableHead>
                  <TableHead className="w-[120px]">Kết quả</TableHead>
                  <TableHead className="w-[110px]">Thời gian</TableHead>
                  <TableHead className="w-[220px]">Ghi chú</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {activeRun.cases.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="align-top text-xs">
                      <div className="font-semibold">{c.id}</div>
                      <div className="text-[11px] text-muted-foreground">{c.category}</div>
                    </TableCell>
                    <TableCell className="text-xs">
                      <p className="font-medium text-foreground">{c.question}</p>
                      {c.retrievedCitations.length > 0 && (
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          Nguồn: {c.retrievedCitations.join(" | ")}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="align-top">
                      {c.passed ? (
                        <Badge className="gap-1 bg-emerald-600 text-white">
                          <CheckCircle2 className="h-3 w-3" /> Đạt
                        </Badge>
                      ) : (
                        <Badge variant="destructive" className="gap-1">
                          <XCircle className="h-3 w-3" /> Chưa đạt
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="align-top font-mono text-xs">{c.latencyMs} ms</TableCell>
                    <TableCell className="align-top text-xs text-muted-foreground">{c.note}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}

      {/* History Runs */}
      <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
        <div className="border-b px-5 py-3 text-sm font-medium">
          Lịch sử các lần đánh giá ({runs.length})
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Thời điểm</TableHead>
              <TableHead>Chế độ</TableHead>
              <TableHead>Tỷ lệ đạt</TableHead>
              <TableHead>Hit@K / MRR</TableHead>
              <TableHead>Guardrail</TableHead>
              <TableHead className="text-right">Xem</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {runs.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="text-xs">
                  {new Date(r.createdAt).toLocaleString("vi-VN")}
                </TableCell>
                <TableCell><Badge variant="outline">{r.mode}</Badge></TableCell>
                <TableCell className="text-xs font-medium">{r.passedCases}/{r.totalCases}</TableCell>
                <TableCell className="text-xs">{pct(r.hitRateAtK)} / {r.meanReciprocalRank}</TableCell>
                <TableCell className="text-xs">{pct(r.guardrailAccuracy)}</TableCell>
                <TableCell className="text-right">
                  <Button type="button" size="sm" variant="outline" onClick={() => setSelectedRun(r)}>
                    Chi tiết
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export default function AdminAiEvaluationPage() {
  return (
    <RequireAdmin>
      <AdminAiEvaluationContent />
    </RequireAdmin>
  );
}
