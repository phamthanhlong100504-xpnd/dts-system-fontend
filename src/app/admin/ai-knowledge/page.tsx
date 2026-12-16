"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  BookOpen,
  CheckCircle2,
  Copy,
  Database,
  Download,
  HelpCircle,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { RequireAdmin } from "@/components/require-admin";
import { AdminPageHeader } from "@/features/admin/foundation/components/admin-page-header";
import {
  backfillAdminKnowledgeEmbeddings,
  createAdminKnowledgeChunk,
  deleteAdminKnowledgeChunk,
  fetchAdminKnowledgeDocuments,
  importAdminKnowledgeChunks,
  reembedAdminKnowledgeChunk,
  searchAdminKnowledgeChunks,
  updateAdminChunkStatus,
  updateAdminDocumentStatus,
  type AdminKnowledgeChunk,
  type CreateKnowledgeChunkRequest,
  type KnowledgeValidityStatus,
} from "@/features/admin/ai-usage/ai-usage-service";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const IMPORT_JSON_TEMPLATE = JSON.stringify(
  [
    {
      documentNumber: "168/2024/NĐ-CP",
      documentTitle: "Nghị định quy định xử phạt vi phạm hành chính về trật tự, an toàn giao thông đường bộ",
      chapter: "II",
      article: "7",
      clause: "7",
      point: "a",
      content: "Phạt tiền từ 4.000.000 đồng đến 6.000.000 đồng đối với người điều khiển xe mô tô, xe gắn máy đi ngược chiều của đường một chiều hoặc đi ngược chiều trên đường có biển Cấm đi ngược chiều.",
      validityStatus: "VALID",
    },
    {
      documentNumber: "QCVN 41:2024/BGTVT (Biển báo)",
      documentTitle: "Danh mục biển báo hiệu đường bộ Việt Nam",
      chapter: "Biển cấm",
      article: "P.102",
      content: "Biển báo P.102 - Cấm đi ngược chiều (Nhóm: Biển cấm). Ý nghĩa: Cấm tất cả các loại phương tiện đi vào theo chiều đặt biển, trừ xe ưu tiên theo quy định.",
      validityStatus: "VALID",
    },
  ],
  null,
  2
);

function AdminAiKnowledgeContent() {
  const queryClient = useQueryClient();
  const [selectedDoc, setSelectedDoc] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [vectorFilter, setVectorFilter] = useState<"ALL" | "MISSING" | "EMBEDDED">("ALL");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);

  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importGuideOpen, setImportGuideOpen] = useState(false);
  const [importFileName, setImportFileName] = useState("");
  const [importItems, setImportItems] = useState<CreateKnowledgeChunkRequest[]>([]);
  const [importInvalidCount, setImportInvalidCount] = useState(0);
  const [importSkipDuplicates, setImportSkipDuplicates] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [detailTarget, setDetailTarget] = useState<AdminKnowledgeChunk | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminKnowledgeChunk | null>(null);
  const [reembeddingId, setReembeddingId] = useState<string | null>(null);
  const [docTitle, setDocTitle] = useState("");
  const [docNumber, setDocNumber] = useState("");
  const [chapter, setChapter] = useState("");
  const [article, setArticle] = useState("");
  const [clause, setClause] = useState("");
  const [point, setPoint] = useState("");
  const [content, setContent] = useState("");

  const docsQuery = useQuery({
    queryKey: ["admin", "ai-knowledge", "documents"],
    queryFn: fetchAdminKnowledgeDocuments,
  });

  const chunksQuery = useQuery({
    queryKey: ["admin", "ai-knowledge", "chunks", selectedDoc, statusFilter, vectorFilter, keyword, page],
    queryFn: () =>
      searchAdminKnowledgeChunks({
        documentNumber: selectedDoc !== "ALL" ? selectedDoc : undefined,
        validityStatus: statusFilter !== "ALL" ? statusFilter : undefined,
        missingEmbedding: vectorFilter === "MISSING" ? true : vectorFilter === "EMBEDDED" ? false : undefined,
        q: keyword.trim() || undefined,
        page,
        size: 15,
      }),
  });

  const invalidateKnowledge = () => {
    queryClient.invalidateQueries({ queryKey: ["admin", "ai-knowledge"] });
  };

  const docStatusMutation = useMutation({
    mutationFn: ({ docNum, status }: { docNum: string; status: KnowledgeValidityStatus }) =>
      updateAdminDocumentStatus(docNum, status),
    onSuccess: (res) => {
      invalidateKnowledge();
      toast.success(`Đã cập nhật ${res.updatedCount} đoạn của ${res.documentNumber} sang ${res.validityStatus}.`);
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Lỗi cập nhật hiệu lực văn bản."),
  });

  const chunkStatusMutation = useMutation({
    mutationFn: ({ chunkId, status }: { chunkId: string; status: KnowledgeValidityStatus }) =>
      updateAdminChunkStatus(chunkId, status),
    onSuccess: () => {
      invalidateKnowledge();
      toast.success("Đã cập nhật trạng thái đoạn tri thức.");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Lỗi cập nhật đoạn tri thức."),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createAdminKnowledgeChunk({
        documentTitle: docTitle,
        documentNumber: docNumber,
        chapter: chapter || undefined,
        article: article || undefined,
        clause: clause || undefined,
        point: point || undefined,
        content,
        validityStatus: "VALID",
      }),
    onSuccess: (created) => {
      invalidateKnowledge();
      if (created.hasGeminiEmbedding) {
        toast.success("Đã thêm tri thức mới và tạo vector embedding 1024 chiều.");
      } else {
        toast.warning(
          created.embeddingError
            ? `Đã lưu nội dung nhưng CHƯA tạo được vector 1024d: ${created.embeddingError}`
            : "Đã lưu nội dung nhưng CHƯA tạo được vector 1024d. Hãy bấm 'Tạo lại vector' ở bảng bên dưới."
        );
      }
      setCreateOpen(false);
      setDocTitle("");
      setDocNumber("");
      setChapter("");
      setArticle("");
      setClause("");
      setPoint("");
      setContent("");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Không thể thêm đoạn tri thức mới."),
  });

  const reembedMutation = useMutation({
    mutationFn: (chunkId: string) => {
      setReembeddingId(chunkId);
      return reembedAdminKnowledgeChunk(chunkId);
    },
    onSuccess: (updated) => {
      invalidateKnowledge();
      if (updated.hasGeminiEmbedding) {
        toast.success("Đã tạo lại vector 1024 chiều thành công.");
      } else {
        toast.error(
          updated.embeddingError
            ? `Chưa tạo được vector 1024d: ${updated.embeddingError}`
            : "Chưa tạo được vector 1024d từ Gemini Embedding."
        );
      }
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Lỗi khi tạo lại vector."),
    onSettled: () => setReembeddingId(null),
  });

  const backfillMutation = useMutation({
    mutationFn: () =>
      backfillAdminKnowledgeEmbeddings({
        documentNumber: selectedDoc !== "ALL" ? selectedDoc : undefined,
        onlyValid: statusFilter === "VALID",
        limit: 25,
      }),
    onSuccess: (res) => {
      invalidateKnowledge();
      if (res.processed === 0) {
        toast.info("Không còn đoạn tri thức nào thiếu vector.");
      } else if (res.failed === 0) {
        toast.success(`Đã tạo bù vector thành công cho ${res.succeeded}/${res.processed} đoạn (còn thiếu ${res.remainingMissing}).`);
      } else {
        toast.warning(
          `Đã tạo được ${res.succeeded}/${res.processed} đoạn, lỗi ${res.failed} (còn thiếu ${res.remainingMissing})${
            res.lastError ? `: ${res.lastError}` : ""
          }`
        );
      }
    },
    onSettled: () => setElapsedSeconds(0),
    onError: (err) => toast.error(err instanceof Error ? err.message : "Lỗi khi tạo bù vector hàng loạt."),
  });

  const deleteMutation = useMutation({
    mutationFn: (chunkId: string) => deleteAdminKnowledgeChunk(chunkId),
    onSuccess: () => {
      invalidateKnowledge();
      setDeleteTarget(null);
      toast.success("Đã xóa đoạn tri thức.");
    },
    onError: (err) => toast.error(err instanceof Error ? err.message : "Không thể xóa đoạn tri thức."),
  });

  const importMutation = useMutation({
    mutationFn: () => importAdminKnowledgeChunks(importItems, importSkipDuplicates),
    onSuccess: (res) => {
      invalidateKnowledge();
      if (res.failedEmbeddings === 0) {
        toast.success(
          `Import xong: thêm ${res.inserted}/${res.totalSubmitted} đoạn (bỏ qua trùng ${res.skippedDuplicates}), đã tạo ${res.embedded} vector 1024d.`
        );
      } else {
        toast.warning(
          `Đã thêm ${res.inserted} đoạn, tạo ${res.embedded} vector, lỗi ${res.failedEmbeddings} vector${
            res.lastError ? `: ${res.lastError}` : ""
          }`
        );
      }
      setImportOpen(false);
      setImportFileName("");
      setImportItems([]);
      setImportInvalidCount(0);
    },
    onSettled: () => setElapsedSeconds(0),
    onError: (err) => toast.error(err instanceof Error ? err.message : "Import tệp tri thức thất bại."),
  });

  const handleCopyImportTemplate = async () => {
    try {
      await navigator.clipboard.writeText(IMPORT_JSON_TEMPLATE);
      toast.success("Đã copy cấu trúc JSON mẫu.");
    } catch {
      toast.error("Trình duyệt không hỗ trợ copy tự động.");
    }
  };

  const handleDownloadImportTemplate = () => {
    const blob = new Blob([IMPORT_JSON_TEMPLATE], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "rag_knowledge_template.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportFileChange = async (file: File | undefined) => {
    if (!file) return;
    try {
      const rawText = await file.text();
      const parsed = JSON.parse(rawText);
      const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.items) ? parsed.items : null;
      if (!list || list.length === 0) {
        toast.error("File JSON phải là mảng [ { ... } ] hoặc object { items: [ ... ] } và không được rỗng.");
        return;
      }
      const normalized: CreateKnowledgeChunkRequest[] = [];
      let invalidCount = 0;
      for (const entry of list) {
        if (
          entry &&
          typeof entry.documentNumber === "string" &&
          entry.documentNumber.trim().length > 0 &&
          typeof entry.documentTitle === "string" &&
          entry.documentTitle.trim().length > 0 &&
          typeof entry.content === "string" &&
          entry.content.trim().length >= 10
        ) {
          normalized.push({
            documentNumber: entry.documentNumber.trim(),
            documentTitle: entry.documentTitle.trim(),
            chapter: typeof entry.chapter === "string" ? entry.chapter : undefined,
            article: typeof entry.article === "string" ? entry.article : undefined,
            clause: typeof entry.clause === "string" ? entry.clause : undefined,
            point: typeof entry.point === "string" ? entry.point : undefined,
            content: entry.content.trim(),
            validityStatus:
              entry.validityStatus === "EXPIRED" || entry.validityStatus === "AMENDED"
                ? entry.validityStatus
                : "VALID",
          });
        } else {
          invalidCount++;
        }
      }
      if (normalized.length === 0) {
        toast.error("Không tìm thấy đoạn tri thức hợp lệ (bắt buộc có documentNumber, documentTitle và content >= 10 ký tự).");
        return;
      }
      setImportFileName(file.name);
      setImportItems(normalized);
      setImportInvalidCount(invalidCount);
    } catch {
      toast.error("Không đọc được file JSON. Vui lòng kiểm tra đúng định dạng JSON.");
    }
  };

  const isLongTaskRunning = importMutation.isPending || backfillMutation.isPending;

  useEffect(() => {
    if (!isLongTaskRunning) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isLongTaskRunning]);

  const docs = docsQuery.data ?? [];
  const totalChunksAll = docs.reduce((acc, d) => acc + d.totalChunks, 0);
  const totalValidAll = docs.reduce((acc, d) => acc + d.validChunks, 0);
  const totalMissingAll = docs.reduce((acc, d) => acc + Math.max(0, d.totalChunks - d.embeddedChunks), 0);
  const chunkPage = chunksQuery.data;
  const totalPages = chunkPage ? Math.max(1, Math.ceil(chunkPage.totalElements / chunkPage.size)) : 1;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Kho tri thức Pháp luật (RAG)"
        description="Theo dõi các văn bản quy phạm pháp luật đã nạp vào pgvector, bật/tắt hiệu lực và bổ sung điều khoản mới."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {totalMissingAll > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => backfillMutation.mutate()}
                disabled={backfillMutation.isPending}
                className="gap-1.5 border-amber-300 text-amber-800 hover:bg-amber-50"
              >
                <Sparkles className="h-4 w-4" />
                {backfillMutation.isPending
                  ? "Đang tạo bù vector..."
                  : `Tạo bù vector thiếu (${totalMissingAll})`}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={invalidateKnowledge}
              disabled={docsQuery.isFetching || chunksQuery.isFetching}
              className="gap-1.5"
            >
              <RefreshCw className="h-4 w-4" />
              Làm mới
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setImportGuideOpen(true)}
              className="gap-1.5"
              title="Xem cấu trúc chuẩn bị file JSON và tải file mẫu"
            >
              <HelpCircle className="h-4 w-4" />
              Hướng dẫn JSON
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setImportOpen(true)}
              className="gap-1.5"
            >
              <Upload className="h-4 w-4" />
              Import file JSON
            </Button>
            <Button type="button" size="sm" onClick={() => setCreateOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Thêm điều khoản mới
            </Button>
          </div>
        }
      />

      {/* Backfill Progress Banner */}
      {backfillMutation.isPending && (
        <div className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 shadow-xs">
          <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-amber-700" />
          <div className="flex-1">
            <div className="font-semibold">Đang gọi Gemini tạo bù vector 1024 chiều còn thiếu (tối đa 25 đoạn/lượt)...</div>
            <div className="text-[11px] text-amber-800">
              Vui lòng giữ nguyên tab trong giây lát. Đã chạy: {elapsedSeconds}s
            </div>
          </div>
        </div>
      )}

      {/* Document Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {docs.map((doc) => {
          const isAllExpired = doc.validChunks === 0 && doc.totalChunks > 0;
          return (
            <div key={doc.documentNumber} className="min-w-0 flex flex-col justify-between rounded-2xl border bg-card p-4 shadow-xs">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                  <Badge variant={isAllExpired ? "secondary" : "default"} className="max-w-full whitespace-normal break-words text-left">
                    {doc.documentNumber}
                  </Badge>
                  <span className="shrink-0 whitespace-nowrap text-xs font-medium text-muted-foreground">
                    {doc.embeddedChunks}/{doc.totalChunks} vector
                  </span>
                </div>
                <p className="mt-2 line-clamp-2 text-sm font-semibold text-foreground" title={doc.documentTitle}>
                  {doc.documentTitle}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span className="text-emerald-700">Hiệu lực: {doc.validChunks}</span>
                  <span>• Hết hiệu lực: {doc.expiredChunks}</span>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2 pt-2 border-t">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="flex-1 text-xs"
                  onClick={() => {
                    setSelectedDoc(doc.documentNumber);
                    setPage(0);
                  }}
                >
                  Xem chunks
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={isAllExpired ? "default" : "outline"}
                  disabled={docStatusMutation.isPending}
                  onClick={() =>
                    docStatusMutation.mutate({
                      docNum: doc.documentNumber,
                      status: isAllExpired ? "VALID" : "EXPIRED",
                    })
                  }
                  className="text-xs"
                >
                  {isAllExpired ? "Kích hoạt" : "Ngừng hiệu lực"}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Tìm theo nội dung điều luật hoặc số Điều..."
            value={keyword}
            onChange={(e) => {
              setKeyword(e.target.value);
              setPage(0);
            }}
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={selectedDoc}
            onValueChange={(v) => {
              setSelectedDoc(v);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-[210px]">
              <SelectValue placeholder="Tất cả văn bản" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả văn bản ({totalChunksAll})</SelectItem>
              {docs.map((d) => (
                <SelectItem key={d.documentNumber} value={d.documentNumber}>
                  {d.documentNumber} ({d.totalChunks})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={statusFilter}
            onValueChange={(v) => {
              setStatusFilter(v);
              setPage(0);
            }}
          >
            <SelectTrigger className="w-[170px]">
              <SelectValue placeholder="Hiệu lực" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Mọi trạng thái</SelectItem>
              <SelectItem value="VALID">VALID ({totalValidAll})</SelectItem>
              <SelectItem value="EXPIRED">EXPIRED</SelectItem>
              <SelectItem value="AMENDED">AMENDED</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={vectorFilter}
            onValueChange={(v) => {
              setVectorFilter(v as "ALL" | "MISSING" | "EMBEDDED");
              setPage(0);
            }}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Vector" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Tất cả vector</SelectItem>
              <SelectItem value="MISSING">Chưa có vector ({totalMissingAll})</SelectItem>
              <SelectItem value="EMBEDDED">Đã có vector 1024d</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Chunks Table */}
      <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
        <div className="flex items-center justify-between border-b px-5 py-3 text-sm">
          <div className="flex items-center gap-2 font-medium">
            <Database className="h-4 w-4 text-primary" />
            <span>Danh sách đoạn tri thức ({chunkPage?.totalElements ?? 0} kết quả)</span>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page <= 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Trước
            </Button>
            <span>
              Trang {page + 1} / {totalPages}
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Sau
            </Button>
          </div>
        </div>

        <Table className="lg:table-fixed">
          <TableHeader>
            <TableRow>
              <TableHead className="w-[175px]">Văn bản / Điều khoản</TableHead>
              <TableHead>Nội dung tri thức</TableHead>
              <TableHead className="w-[95px]">Vector</TableHead>
              <TableHead className="w-[100px]">Trạng thái</TableHead>
              <TableHead className="w-[215px] text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(chunkPage?.items ?? []).map((item) => (
              <TableRow key={item.id}>
                <TableCell className="whitespace-normal break-words align-top text-xs">
                  <div className="font-semibold text-foreground">{item.documentNumber}</div>
                  <div className="text-muted-foreground">
                    {[
                      item.chapter ? `Ch.${item.chapter}` : null,
                      item.article ? `Điều ${item.article}` : null,
                      item.clause ? `K.${item.clause}` : null,
                      item.point ? `Điểm ${item.point}` : null,
                    ]
                      .filter(Boolean)
                      .join(" • ") || "Chung"}
                  </div>
                </TableCell>
                <TableCell className="whitespace-normal break-words align-top text-xs leading-relaxed text-foreground">
                  <button
                    type="button"
                    onClick={() => setDetailTarget(item)}
                    className="group w-full rounded-md text-left transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    title="Bấm để xem toàn bộ nội dung điều khoản"
                  >
                    <p className="line-clamp-2 break-words">{item.content}</p>
                    <span className="mt-1 inline-block text-[11px] font-medium text-primary/80 group-hover:underline">
                      Xem đầy đủ
                    </span>
                  </button>
                </TableCell>
                <TableCell className="align-top text-xs">
                  {item.hasGeminiEmbedding ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> 1024d
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-600">
                      <XCircle className="h-3.5 w-3.5" /> Chưa có
                    </span>
                  )}
                </TableCell>
                <TableCell className="align-top">
                  <Badge variant={item.validityStatus === "VALID" ? "default" : "secondary"}>
                    {item.validityStatus}
                  </Badge>
                </TableCell>
                <TableCell className="align-top text-right">
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {!item.hasGeminiEmbedding && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={reembeddingId === item.id || reembedMutation.isPending}
                        onClick={() => reembedMutation.mutate(item.id)}
                        className="gap-1 border-amber-300 text-xs text-amber-800 hover:bg-amber-50"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {reembeddingId === item.id ? "Đang tạo..." : "Tạo lại vector"}
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={chunkStatusMutation.isPending}
                      onClick={() =>
                        chunkStatusMutation.mutate({
                          chunkId: item.id,
                          status: item.validityStatus === "VALID" ? "EXPIRED" : "VALID",
                        })
                      }
                      className="text-xs"
                    >
                      {item.validityStatus === "VALID" ? "Đánh dấu EXPIRED" : "Khôi phục VALID"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={deleteMutation.isPending}
                      onClick={() => setDeleteTarget(item)}
                      className="gap-1 border-destructive/40 text-xs text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Xóa
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Full Content Detail Dialog */}
      <Dialog open={detailTarget !== null} onOpenChange={(open) => !open && setDetailTarget(null)}>
        <DialogContent className="sm:max-w-2xl w-[95vw] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              <span>{detailTarget?.documentNumber}</span>
              {detailTarget && (
                <Badge variant={detailTarget.validityStatus === "VALID" ? "default" : "secondary"}>
                  {detailTarget.validityStatus}
                </Badge>
              )}
              {detailTarget && (
                <Badge variant="outline">
                  {detailTarget.hasGeminiEmbedding ? "Vector 1024d" : "Chưa có vector"}
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription className="text-left">
              {detailTarget?.documentTitle}
              {detailTarget && (
                <span className="mt-1 block text-xs font-medium text-foreground">
                  {[
                    detailTarget.chapter ? `Chương ${detailTarget.chapter}` : null,
                    detailTarget.article ? `Điều ${detailTarget.article}` : null,
                    detailTarget.clause ? `Khoản ${detailTarget.clause}` : null,
                    detailTarget.point ? `Điểm ${detailTarget.point}` : null,
                  ]
                    .filter(Boolean)
                    .join(" • ") || "Nội dung chung"}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          {detailTarget && (
            <div className="max-h-[55vh] overflow-y-auto rounded-lg border bg-muted/30 p-4 text-sm leading-relaxed whitespace-pre-wrap text-foreground">
              {detailTarget.content}
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDetailTarget(null)}>
              Đóng
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteTarget !== null} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Xác nhận xóa đoạn tri thức</DialogTitle>
            <DialogDescription>
              Thao tác này sẽ xóa vĩnh viễn đoạn tri thức{" "}
              <span className="font-semibold text-foreground">{deleteTarget?.documentNumber}</span> khỏi cơ sở dữ liệu
              pgvector.{" "}
              {deleteTarget?.validityStatus === "VALID" && (
                <span className="font-medium text-destructive">
                  Lưu ý: Đoạn tri thức này đang có hiệu lực (VALID).
                </span>
              )}{" "}
              Bạn chắc chắn muốn xóa?
            </DialogDescription>
          </DialogHeader>
          {deleteTarget && (
            <div className="rounded-lg border bg-muted/40 p-3 text-xs text-muted-foreground line-clamp-3">
              {deleteTarget.content}
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDeleteTarget(null)}>
              Hủy
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={!deleteTarget || deleteMutation.isPending}
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
            >
              {deleteMutation.isPending ? "Đang xóa..." : "Xóa vĩnh viễn"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* JSON Format Guide Dialog */}
      <Dialog open={importGuideOpen} onOpenChange={setImportGuideOpen}>
        <DialogContent className="sm:max-w-lg w-[92vw] max-h-[82vh] overflow-y-auto overflow-x-hidden p-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <HelpCircle className="h-4 w-4 shrink-0 text-primary" />
              <span>Hướng dẫn file JSON Import</span>
            </DialogTitle>
            <DialogDescription className="text-xs">
              Dùng chung cho mọi loại tri thức: luật, nghị định, thông tư, biển báo hoặc tài liệu ôn tập.
            </DialogDescription>
          </DialogHeader>

          <div className="min-w-0 space-y-3 text-[11.5px] leading-relaxed">
            <div className="rounded-lg border bg-muted/30 p-2.5 space-y-1">
              <div className="font-semibold text-foreground">1. Yêu cầu chung</div>
              <ul className="list-disc pl-4 space-y-0.5 text-muted-foreground">
                <li>
                  Hỗ trợ mảng <code className="rounded bg-muted px-1">[ &#123;...&#125; ]</code> hoặc{" "}
                  <code className="rounded bg-muted px-1">&#123; &quot;items&quot;: [...] &#125;</code> (UTF-8).
                </li>
                <li>
                  Tối đa <span className="font-semibold text-foreground">500 đoạn / lần</span> (lớn hơn thì tách nhiều
                  file; tự chống trùng).
                </li>
                <li>
                  Hệ thống tự tạo chỉ mục FTS và gọi Gemini{" "}
                  <code className="rounded bg-muted px-1">batchEmbedContents</code> (20 đoạn/lô) sinh vector 1024d.
                </li>
              </ul>
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-foreground">2. Các trường dữ liệu</div>
              <div className="overflow-hidden rounded-lg border">
                <table className="w-full table-fixed text-left text-[11.5px]">
                  <thead className="bg-muted/50 text-foreground">
                    <tr>
                      <th className="w-[34%] px-2.5 py-1.5 font-medium">Trường</th>
                      <th className="w-[18%] px-2 py-1.5 font-medium">Bắt buộc</th>
                      <th className="w-[48%] px-2.5 py-1.5 font-medium">Mô tả</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    <tr>
                      <td className="break-words px-2.5 py-1.5 font-mono">documentNumber</td>
                      <td className="px-2 py-1.5 font-semibold text-destructive">Có</td>
                      <td className="break-words px-2.5 py-1.5 text-muted-foreground">
                        Số hiệu/mã nguồn (VD: <code className="bg-muted px-1">168/2024/NĐ-CP</code>)
                      </td>
                    </tr>
                    <tr>
                      <td className="break-words px-2.5 py-1.5 font-mono">documentTitle</td>
                      <td className="px-2 py-1.5 font-semibold text-destructive">Có</td>
                      <td className="break-words px-2.5 py-1.5 text-muted-foreground">Tên văn bản hoặc chủ đề</td>
                    </tr>
                    <tr>
                      <td className="break-words px-2.5 py-1.5 font-mono">content</td>
                      <td className="px-2 py-1.5 font-semibold text-destructive">Có</td>
                      <td className="break-words px-2.5 py-1.5 text-muted-foreground">
                        Nội dung đầy đủ (<span className="font-medium text-foreground">10–10.000</span> ký tự)
                      </td>
                    </tr>
                    <tr>
                      <td className="break-words px-2.5 py-1.5 font-mono">chapter, article, clause, point</td>
                      <td className="px-2 py-1.5 text-muted-foreground">Không</td>
                      <td className="break-words px-2.5 py-1.5 text-muted-foreground">
                        Chương/Nhóm, Điều/Mã biển, Khoản, Điểm
                      </td>
                    </tr>
                    <tr>
                      <td className="break-words px-2.5 py-1.5 font-mono">validityStatus</td>
                      <td className="px-2 py-1.5 text-muted-foreground">Không</td>
                      <td className="break-words px-2.5 py-1.5 text-muted-foreground">
                        <code className="bg-muted px-1">VALID</code> (mặc định),{" "}
                        <code className="bg-muted px-1">EXPIRED</code>, <code className="bg-muted px-1">AMENDED</code>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div className="min-w-0 space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-foreground">3. File JSON mẫu</span>
                <div className="flex items-center gap-1.5">
                  <Button type="button" size="sm" variant="outline" onClick={handleCopyImportTemplate} className="h-7 gap-1 px-2 text-[11px]">
                    <Copy className="h-3 w-3" />
                    Copy mẫu
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={handleDownloadImportTemplate} className="h-7 gap-1 px-2 text-[11px]">
                    <Download className="h-3 w-3" />
                    Tải file mẫu (.json)
                  </Button>
                </div>
              </div>
              <pre className="max-h-40 overflow-y-auto overflow-x-hidden whitespace-pre-wrap break-words rounded-lg border bg-slate-950 p-2.5 text-[10.5px] leading-relaxed text-slate-100">
                {IMPORT_JSON_TEMPLATE}
              </pre>
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setImportGuideOpen(false)}>
              Đóng
            </Button>
            <Button
              type="button"
              onClick={() => {
                setImportGuideOpen(false);
                setImportOpen(true);
              }}
            >
              Mở hộp thoại Import
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Import JSON Dialog */}
      <Dialog open={importOpen} onOpenChange={(open) => !importMutation.isPending && setImportOpen(open)}>
        <DialogContent className="sm:max-w-lg w-[92vw]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-primary" />
              Import tri thức pháp luật từ file JSON
            </DialogTitle>
            <DialogDescription>
              Tải lên file JSON (tối đa 500 đoạn/lần). Hệ thống tự động gọi Gemini{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">batchEmbedContents</code> để sinh vector 1024
              chiều.{" "}
              <button
                type="button"
                disabled={importMutation.isPending}
                onClick={() => {
                  setImportOpen(false);
                  setImportGuideOpen(true);
                }}
                className="font-medium text-primary underline underline-offset-2 hover:text-primary/80 disabled:opacity-50"
              >
                Xem hướng dẫn &amp; tải file mẫu
              </button>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Chọn file JSON *</Label>
              <Input
                type="file"
                accept=".json,application/json"
                disabled={importMutation.isPending}
                onChange={(e) => handleImportFileChange(e.target.files?.[0])}
              />
            </div>
            {importItems.length > 0 && (
              <div className="rounded-lg border bg-emerald-50/60 p-3 text-xs text-emerald-900 space-y-1">
                <div>
                  Đã đọc <span className="font-semibold">{importItems.length}</span> đoạn tri thức hợp lệ từ{" "}
                  <span className="font-medium">{importFileName}</span> (văn bản đầu:{" "}
                  <span className="font-medium">{importItems[0].documentNumber}</span>).
                </div>
                {importInvalidCount > 0 && (
                  <div className="text-amber-800">
                    Bỏ qua <span className="font-semibold">{importInvalidCount}</span> dòng thiếu{" "}
                    <code className="bg-amber-100 px-1">documentNumber</code>,{" "}
                    <code className="bg-amber-100 px-1">documentTitle</code> hoặc{" "}
                    <code className="bg-amber-100 px-1">content &lt; 10</code> ký tự.
                  </div>
                )}
              </div>
            )}
            <label className="flex items-center gap-2 text-xs text-foreground">
              <input
                type="checkbox"
                checked={importSkipDuplicates}
                disabled={importMutation.isPending}
                onChange={(e) => setImportSkipDuplicates(e.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
              Bỏ qua các đoạn đã tồn tại (chống trùng lặp khi chạy lại)
            </label>
            {importMutation.isPending && (
              <div className="rounded-xl border border-blue-200 bg-blue-50/80 p-3 text-xs text-blue-950 space-y-2">
                <div className="flex items-center gap-2 font-semibold">
                  <RefreshCw className="h-4 w-4 shrink-0 animate-spin text-blue-600" />
                  <span>
                    Đang lưu {importItems.length} đoạn &amp; gọi Gemini tạo vector 1024d... ({elapsedSeconds}s)
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-blue-200">
                  <div className="h-full w-1/2 animate-pulse rounded-full bg-blue-600" />
                </div>
                <p className="text-[11px] text-blue-800">
                  Hệ thống đang xử lý theo từng lô 20 đoạn (~10–25 giây cho 200+ đoạn). Vui lòng không đóng tab.
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={importMutation.isPending}
              onClick={() => setImportOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              disabled={importItems.length === 0 || importMutation.isPending}
              onClick={() => importMutation.mutate()}
              className="gap-1.5"
            >
              {importMutation.isPending && <RefreshCw className="h-4 w-4 animate-spin" />}
              {importMutation.isPending
                ? `Đang xử lý (${elapsedSeconds}s)...`
                : `Import ${importItems.length > 0 ? `${importItems.length} đoạn` : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Chunk Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-3xl w-[95vw] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              Thêm đoạn tri thức pháp luật mới
            </DialogTitle>
            <DialogDescription>
              Hệ thống sẽ tự động tạo vector nhúng Gemini 1024 chiều và chỉ mục Full-Text Search.
            </DialogDescription>
          </DialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Số hiệu văn bản *</Label>
                <Input required placeholder="VD: 168/2024/NĐ-CP" value={docNumber} onChange={(e) => setDocNumber(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Tên văn bản *</Label>
                <Input required placeholder="Nghị định xử phạt vi phạm..." value={docTitle} onChange={(e) => setDocTitle(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Chương</Label>
                <Input placeholder="VD: II" value={chapter} onChange={(e) => setChapter(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Điều</Label>
                <Input placeholder="VD: 7" value={article} onChange={(e) => setArticle(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Khoản</Label>
                <Input placeholder="VD: 1" value={clause} onChange={(e) => setClause(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Điểm</Label>
                <Input placeholder="VD: a" value={point} onChange={(e) => setPoint(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <Label>Nội dung điều khoản *</Label>
                <span className="text-xs text-muted-foreground">
                  {content.length} / 10.000 ký tự (tối thiểu 10)
                </span>
              </div>
              <textarea
                required
                minLength={10}
                rows={9}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Nhập nội dung đầy đủ bảo toàn ngữ cảnh Chương/Điều/Khoản..."
                className="min-h-[220px] w-full resize-y rounded-md border bg-background px-3.5 py-2.5 text-sm leading-relaxed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                Hủy
              </Button>
              <Button type="submit" disabled={createMutation.isPending}>
                {createMutation.isPending ? "Đang lưu & tạo vector..." : "Lưu vào Kho Tri thức"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AdminAiKnowledgePage() {
  return (
    <RequireAdmin>
      <AdminAiKnowledgeContent />
    </RequireAdmin>
  );
}
