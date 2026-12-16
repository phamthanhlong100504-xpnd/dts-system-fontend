"use client";

import Link from "next/link";
import { Fragment, Suspense, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Search, Pencil, Trash2, Loader2, Ellipsis, CheckCircle2, GitBranch, Archive, FileSpreadsheet, HelpCircle } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { MediaImage } from "@/components/ui/media-image";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OfficialBankBrowser } from "@/features/admin/components/official-bank-browser";
import { CsvQuestionImportDialog } from "@/features/admin/components/csv-question-import-dialog";
import { QuestionImportGuideDialog } from "@/features/admin/components/question-import-guide-dialog";
import { ChaptersWorkspace } from "@/features/admin/questions/chapters-workspace";
import { AdminCan, useAdminAccess } from "@/features/admin/foundation/admin-access-provider";
import { AdminPageState } from "@/features/admin/foundation/components/admin-page-state";
import { AdminPageHeader } from "@/features/admin/foundation/components/admin-page-header";
import { adminQuestionTypeLabel, adminStatusLabel } from "@/features/admin/foundation/admin-ui-labels";
import { adminFailure } from "@/features/admin/foundation/admin-errors";
import {
  useAdminQuestionDetail,
  useAdminQuestions,
  useArchiveQuestion,
  useDeleteQuestion,
  usePublishQuestion,
  useReviseQuestion,
} from "@/features/admin/use-admin-content";
import styles from "@/features/admin/questions/admin-questions.module.css";

function StatusBadge({ status }: { status: string }) {
  return <Badge variant="secondary" className={status === "PUBLISHED" ? styles.publishedBadge : undefined}>{adminStatusLabel(status)}</Badge>;
}

export default function AdminQuestionsPage() {
  return (
    <Suspense fallback={<div className={styles.page}><Skeleton className="h-48 w-full rounded-2xl" /></div>}>
      <AdminQuestionsPageContent />
    </Suspense>
  );
}

function AdminQuestionsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { can } = useAdminAccess();
  const canReadChapters = can("chapters", "read");
  const requestedTab = searchParams.get("tab");
  const requestChapterLeave = useRef<((next: () => void) => void) | null>(null);
  const [manualTab, setManualTab] = useState<"official" | "others" | "chapters" | null>(null);
  const sectionTab: "official" | "others" | "chapters" = manualTab
    ?? (requestedTab === "chapters" && canReadChapters
      ? "chapters"
      : requestedTab === "others"
        ? "others"
        : "official");
  const [activeTab, setActiveTab] = useState<"ALL" | "PUBLISHED" | "DRAFT" | "ARCHIVED">("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(0);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [viewingId, setViewingId] = useState<string | null>(null);
  const [csvCustomOpen, setCsvCustomOpen] = useState(false);
  const [customGuideOpen, setCustomGuideOpen] = useState(false);

  const { data: questions = [], isLoading, isError: questionsError } = useAdminQuestions();
  const deleteMutation = useDeleteQuestion();
  const publishMutation = usePublishQuestion();
  const archiveMutation = useArchiveQuestion();
  const reviseMutation = useReviseQuestion();

  const filteredQuestions = questions.filter((q) => {
    if (activeTab !== "ALL" && q.status !== activeTab) return false;
    if (
      searchQuery &&
      !q.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !q.id.toLowerCase().includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const statuses = ["ALL", "PUBLISHED", "DRAFT", "ARCHIVED"] as const;

  const pageSize = 20;
  const totalPages = Math.ceil(filteredQuestions.length / pageSize);
  const displayedPage = Math.min(currentPage, Math.max(0, totalPages - 1));
  const visibleQuestions = filteredQuestions.slice(displayedPage * pageSize, (displayedPage + 1) * pageSize);

  const handleDelete = (rawId: string, title: string) => {
    if (!rawId) {
      toast.error("Không tìm thấy câu hỏi cần chỉnh sửa");
      return;
    }
    const confirmed = window.confirm(`Xóa câu hỏi:\n"${title.substring(0, 80)}..."?\n\nHành động này không thể hoàn tác.`);
    if (!confirmed) return;

    setDeletingId(rawId);
    deleteMutation.mutate(rawId, {
      onSuccess: () => {
        toast.success("Đã xóa câu hỏi thành công");
        setDeletingId(null);
      },
      onError: () => {
        toast.error("Xóa câu hỏi thất bại. Vui lòng thử lại.");
        setDeletingId(null);
      },
    });
  };

  const handlePublish = (rawId: string) => {
    setBusyId(rawId);
    publishMutation.mutate(rawId, {
      onSuccess: () => {
        toast.success("Đã công bố câu hỏi & đồng bộ dữ liệu sang Practice!");
        setBusyId(null);
      },
      onError: (err) => {
        toast.error(adminFailure(err, "Công bố câu hỏi thất bại.").message);
        setBusyId(null);
      },
    });
  };

  const handleArchive = (rawId: string) => {
    if (!window.confirm("Lưu trữ câu hỏi này? Câu hỏi sẽ chuyển sang trạng thái chỉ xem và ngừng sử dụng cho lượt thi mới.")) return;
    setBusyId(rawId);
    archiveMutation.mutate(rawId, {
      onSuccess: () => {
        toast.success("Đã chuyển câu hỏi sang trạng thái Lưu trữ.");
        setBusyId(null);
      },
      onError: (err) => {
        toast.error(adminFailure(err, "Lưu trữ câu hỏi thất bại.").message);
        setBusyId(null);
      },
    });
  };

  const handleRevise = (rawId: string) => {
    setBusyId(rawId);
    reviseMutation.mutate(
      { id: rawId, payload: { publishImmediately: false } },
      {
        onSuccess: (created) => {
          toast.success("Đã lưu trữ bản cũ và tạo bản nháp mới.");
          setBusyId(null);
          router.push(`/admin/questions/edit/${created.id}`);
        },
        onError: (err) => {
          toast.error(adminFailure(err, "Tạo phiên bản mới thất bại.").message);
          setBusyId(null);
        },
      }
    );
  };

  return (
    <div className={styles.page}>
      <AdminPageHeader title="Ngân hàng câu hỏi" />

      <Tabs
        value={sectionTab}
        onValueChange={(value) => {
          if (value !== "official" && value !== "others" && value !== "chapters") return;
          const changeTab = () => {
            setViewingId(null);
            setManualTab(value);
          };
          if (sectionTab === "chapters" && requestChapterLeave.current) requestChapterLeave.current(changeTab);
          else changeTab();
        }}
        className={styles.tabShell}
      >
        <TabsList className={styles.tabList}>
          <TabsTrigger value="official" className={styles.tabTrigger}>Ngân hàng chuẩn</TabsTrigger>
          <TabsTrigger value="others" className={styles.tabTrigger}>Câu hỏi biên soạn</TabsTrigger>
          {canReadChapters && (
            <TabsTrigger value="chapters" className={styles.tabTrigger}>Quản lý chương</TabsTrigger>
          )}
        </TabsList>

        <TabsContent value="official" className="space-y-4">
          <OfficialBankBrowser view="questions" questionsView />
        </TabsContent>

        <TabsContent value="others" className="space-y-3">
          <AdminCan resource="questions" action="create">
            <div className="flex flex-wrap items-center gap-2">
              <Button asChild size="sm">
                <Link href="/admin/questions/create"><Plus aria-hidden="true" />Tạo câu hỏi</Link>
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setCustomGuideOpen(true)}
                title="Xem hướng dẫn định dạng file JSON/CSV và tải file mẫu"
              >
                <HelpCircle aria-hidden="true" />Hướng dẫn nhập
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setCsvCustomOpen(true)}>
                <FileSpreadsheet aria-hidden="true" />Nhập JSON / CSV
              </Button>
            </div>
          </AdminCan>
          <section className={styles.filterCard}>
            <div className={styles.toolbar}>
              <div className={styles.filterPills}>
                {statuses.map((status) => (
                  <Button
                    key={status}
                    variant={activeTab === status ? "default" : "outline"}
                    size="sm"
                    aria-pressed={activeTab === status}
                    onClick={() => {
                      setActiveTab(status);
                      setCurrentPage(0);
                      setViewingId(null);
                    }}
                    className={styles.filterPill}
                  >
                    {status === "ALL" ? `Tất cả (${questions.length})` : `${adminStatusLabel(status)} (${questions.filter((q) => q.status === status).length})`}
                  </Button>
                ))}
              </div>

              <div className={styles.searchBox}>
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  aria-label="Tìm câu hỏi biên soạn"
                  placeholder="Tìm nội dung hoặc mã câu"
                  value={searchQuery}
                  onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(0); setViewingId(null); }}
                  className={styles.searchInput}
                />
              </div>
            </div>
          </section>

          <section className={styles.tableCard}>
            <div className={styles.tableWrap}>
              <table className={styles.table} data-theory-list role="table">
                <thead role="rowgroup">
                  <tr role="row">
                    <th role="columnheader" className="w-28">Mã câu</th>
                    <th role="columnheader">Nội dung câu hỏi</th>
                    <th role="columnheader" className="w-36">Loại câu</th>
                    <th role="columnheader" className="w-32">Trạng thái</th>
                    <th role="columnheader" className="w-28 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {questionsError ? (
                    <tr role="row">
                      <td role="cell" colSpan={5} className={styles.emptyState}>Không tải được danh sách câu hỏi. Vui lòng kiểm tra quyền truy cập hoặc thử lại.</td>
                    </tr>
                  ) : isLoading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i} role="row">
                        <td role="cell"><Skeleton className="h-4 w-20" /></td>
                        <td role="cell"><Skeleton className="h-4 w-full max-w-xs" /></td>
                        <td role="cell"><Skeleton className="h-4 w-24" /></td>
                        <td role="cell"><Skeleton className="h-5 w-20 rounded-full" /></td>
                        <td role="cell"><Skeleton className="ml-auto h-8 w-16" /></td>
                      </tr>
                    ))
                  ) : filteredQuestions.length === 0 ? (
                    <tr role="row">
                      <td role="cell" colSpan={5} className={styles.emptyState}>
                        {searchQuery ? "Không tìm thấy câu hỏi phù hợp." : "Chưa có câu hỏi biên soạn trong hệ thống."}
                      </td>
                    </tr>
                  ) : (
                    visibleQuestions.map((q) => (
                      <Fragment key={q.rawId || q.id}>
                        <tr role="row">
                          <td role="cell" data-label="Mã câu" className={styles.codeCell}>{q.id}</td>
                          <td role="cell" data-label="Nội dung" className={styles.questionText}>
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                              <span className="line-clamp-2">{q.title}</span>
                              {q.isCritical && <Badge variant="outline" className={styles.criticalBadge}>Điểm liệt</Badge>}
                            </div>
                          </td>
                          <td role="cell" data-label="Loại câu" className="text-muted-foreground">{adminQuestionTypeLabel(q.type)}</td>
                          <td role="cell" data-label="Trạng thái"><StatusBadge status={q.status} /></td>
                          <td role="cell" data-label="Thao tác" className="text-right">
                            <div className="flex flex-wrap items-center justify-end gap-1">
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-expanded={Boolean(q.rawId && viewingId === q.rawId)}
                                disabled={!q.rawId}
                                onClick={() => setViewingId(viewingId === q.rawId ? null : q.rawId)}
                              >
                                {q.rawId && viewingId === q.rawId ? "Thu gọn" : "Xem chi tiết"}
                              </Button>
                              {q.rawId && q.status !== "ARCHIVED" && (can("questions", "update") || can("questions", "delete")) && (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button type="button" variant="ghost" size="icon-sm" aria-label={`Thao tác câu hỏi ${q.id}`}>
                                      <Ellipsis aria-hidden="true" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end" className="w-max">
                                    {can("questions", "update") && (
                                      <>
                                        <DropdownMenuItem asChild>
                                          <Link href={`/admin/questions/edit/${q.rawId}`}><Pencil />Chỉnh sửa</Link>
                                        </DropdownMenuItem>
                                        {q.status === "PUBLISHED" ? (
                                          <>
                                            <DropdownMenuItem disabled={busyId === q.rawId} onSelect={() => handleRevise(q.rawId)}><GitBranch />Tạo phiên bản mới</DropdownMenuItem>
                                            <DropdownMenuItem disabled={busyId === q.rawId} onSelect={() => handleArchive(q.rawId)}><Archive />Lưu trữ</DropdownMenuItem>
                                          </>
                                        ) : (
                                          <DropdownMenuItem disabled={busyId === q.rawId} onSelect={() => handlePublish(q.rawId)}><CheckCircle2 />Công bố</DropdownMenuItem>
                                        )}
                                      </>
                                    )}
                                    {can("questions", "delete") && (
                                      <DropdownMenuItem
                                        variant="destructive"
                                        disabled={deletingId === q.rawId || q.status === "PUBLISHED"}
                                        onSelect={() => handleDelete(q.rawId, q.title)}
                                      >
                                        <Trash2 />Xóa
                                      </DropdownMenuItem>
                                    )}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              )}
                              {q.rawId && (busyId === q.rawId || deletingId === q.rawId) && <Loader2 className="size-4 animate-spin" aria-label="Đang xử lý" />}
                            </div>
                          </td>
                        </tr>
                        {q.rawId && viewingId === q.rawId && (
                          <tr role="row">
                            <td role="cell" colSpan={5}>
                              <QuestionPreview questionId={q.rawId} />
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className={styles.footerBar}>
              <span>Hiển thị {visibleQuestions.length} / {filteredQuestions.length} câu hỏi</span>
              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" disabled={displayedPage === 0} onClick={() => { setCurrentPage(displayedPage - 1); setViewingId(null); }}>Trang trước</Button>
                  <span>Trang {displayedPage + 1} / {totalPages}</span>
                  <Button variant="outline" size="sm" disabled={displayedPage + 1 >= totalPages} onClick={() => { setCurrentPage(displayedPage + 1); setViewingId(null); }}>Trang sau</Button>
                </div>
              )}
            </div>
          </section>
        </TabsContent>

        {canReadChapters && (
          <TabsContent value="chapters" className="space-y-4">
            <ChaptersWorkspace leaveGuardRef={requestChapterLeave} />
          </TabsContent>
        )}
      </Tabs>

      <QuestionImportGuideDialog
        mode="CUSTOM"
        open={customGuideOpen}
        onOpenChange={setCustomGuideOpen}
        onOpenImport={() => setCsvCustomOpen(true)}
      />

      <CsvQuestionImportDialog
        mode="CUSTOM"
        open={csvCustomOpen}
        onOpenChange={setCsvCustomOpen}
        onOpenGuide={() => setCustomGuideOpen(true)}
      />
    </div>
  );
}

function QuestionPreview({ questionId }: { questionId: string }) {
  const detail = useAdminQuestionDetail(questionId);
  if (detail.isPending) return <AdminPageState state="loading" title="Đang tải chi tiết câu hỏi" />;
  if (detail.isError || !detail.data) {
    return <AdminPageState state="error" title="Không tải được chi tiết câu hỏi" error={detail.error} onRetry={() => void detail.refetch()} />;
  }
  const question = detail.data;

  return (
    <section className={styles.bankQuestionDetail} aria-label="Chi tiết câu hỏi">
      <p className={styles.questionContent}>{question.title}</p>
      {question.imageUrl && (
        <MediaImage src={question.imageUrl} alt="Hình ảnh minh họa" className="mx-auto max-h-64 max-w-full rounded-lg border object-contain" />
      )}
      {question.options?.length ? (
        <div className={styles.optionsGrid}>
          {question.options.map((option, index) => {
            const isCorrect = option.isCorrect || option.is_correct || option.correct;
            return (
              <p key={index} className={`${styles.optionItem} ${isCorrect ? styles.optionCorrect : ""}`}>
                <strong>{option.label || String.fromCharCode(65 + index)}. </strong>
                {option.content || option.text}
                {isCorrect && <span className="ml-2 font-semibold">✓ Đáp án đúng</span>}
              </p>
            );
          })}
        </div>
      ) : <p className="text-sm text-muted-foreground">Không có lựa chọn nào.</p>}
      {question.explanation && <p className="rounded-lg bg-primary/5 p-3 text-sm"><strong>Giải thích </strong>{question.explanation}</p>}
    </section>
  );
}
