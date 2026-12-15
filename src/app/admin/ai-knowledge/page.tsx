"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  BookOpen,
  CheckCircle2,
  Database,
  Plus,
  RefreshCw,
  Search,
  XCircle,
} from "lucide-react";
import { RequireAdmin } from "@/components/require-admin";
import { AdminPageHeader } from "@/features/admin/foundation/components/admin-page-header";
import {
  createAdminKnowledgeChunk,
  fetchAdminKnowledgeDocuments,
  searchAdminKnowledgeChunks,
  updateAdminChunkStatus,
  updateAdminDocumentStatus,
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

function AdminAiKnowledgeContent() {
  const queryClient = useQueryClient();
  const [selectedDoc, setSelectedDoc] = useState<string>("ALL");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);

  const [createOpen, setCreateOpen] = useState(false);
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
    queryKey: ["admin", "ai-knowledge", "chunks", selectedDoc, statusFilter, keyword, page],
    queryFn: () =>
      searchAdminKnowledgeChunks({
        documentNumber: selectedDoc !== "ALL" ? selectedDoc : undefined,
        validityStatus: statusFilter !== "ALL" ? statusFilter : undefined,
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
      toast.success(
        created.hasGeminiEmbedding
          ? "Đã thêm tri thức mới và tạo vector embedding 1024 chiều."
          : "Đã thêm tri thức mới (chỉ mục từ khóa FTS)."
      );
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

  const docs = docsQuery.data ?? [];
  const totalChunksAll = docs.reduce((acc, d) => acc + d.totalChunks, 0);
  const totalValidAll = docs.reduce((acc, d) => acc + d.validChunks, 0);
  const chunkPage = chunksQuery.data;
  const totalPages = chunkPage ? Math.max(1, Math.ceil(chunkPage.totalElements / chunkPage.size)) : 1;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Kho tri thức Pháp luật (RAG)"
        description="Theo dõi các văn bản quy phạm pháp luật đã nạp vào pgvector, bật/tắt hiệu lực và bổ sung điều khoản mới."
        actions={
          <div className="flex items-center gap-2">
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
            <Button type="button" size="sm" onClick={() => setCreateOpen(true)} className="gap-1.5">
              <Plus className="h-4 w-4" />
              Thêm điều khoản mới
            </Button>
          </div>
        }
      />

      {/* Document Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {docs.map((doc) => {
          const isAllExpired = doc.validChunks === 0 && doc.totalChunks > 0;
          return (
            <div key={doc.documentNumber} className="flex flex-col justify-between rounded-2xl border bg-card p-4 shadow-xs">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Badge variant={isAllExpired ? "secondary" : "default"}>{doc.documentNumber}</Badge>
                  <span className="text-xs font-medium text-muted-foreground">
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

        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-[210px]">Văn bản / Điều khoản</TableHead>
              <TableHead>Nội dung tri thức</TableHead>
              <TableHead className="w-[110px]">Vector</TableHead>
              <TableHead className="w-[120px]">Trạng thái</TableHead>
              <TableHead className="w-[140px] text-right">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(chunkPage?.items ?? []).map((item) => (
              <TableRow key={item.id}>
                <TableCell className="align-top text-xs">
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
                <TableCell className="text-xs leading-relaxed text-foreground">
                  <p className="line-clamp-3">{item.content}</p>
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
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Add Chunk Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-lg">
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
            className="space-y-3"
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Số hiệu văn bản *</Label>
                <Input required placeholder="VD: 168/2024/NĐ-CP" value={docNumber} onChange={(e) => setDocNumber(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Tên văn bản *</Label>
                <Input required placeholder="Nghị định xử phạt..." value={docTitle} onChange={(e) => setDocTitle(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-4 gap-2">
              <Input placeholder="Chương" value={chapter} onChange={(e) => setChapter(e.target.value)} />
              <Input placeholder="Điều" value={article} onChange={(e) => setArticle(e.target.value)} />
              <Input placeholder="Khoản" value={clause} onChange={(e) => setClause(e.target.value)} />
              <Input placeholder="Điểm" value={point} onChange={(e) => setPoint(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Nội dung điều khoản *</Label>
              <textarea
                required
                minLength={10}
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Nhập nội dung đầy đủ bảo toàn ngữ cảnh Chương/Điều/Khoản..."
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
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
