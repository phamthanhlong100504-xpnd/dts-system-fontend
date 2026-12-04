"use client";

import { useState } from "react";
import {
  FolderTree,
  Plus,
  Trash2,
  Sparkles,
  Loader2,
  FileText,
  ArrowUp,
  ArrowDown,
  Search,
  Edit2,
  CheckCircle2,
  Archive,
} from "lucide-react";
import { toast } from "sonner";
import { adminQuestionTypeLabel } from "@/features/admin/foundation/admin-ui-labels";
import { AdminCan } from "@/features/admin/foundation/admin-access-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { OfficialBankBrowser } from "@/features/admin/components/official-bank-browser";
import {
  useAdminChapters,
  useCreateChapter,
  useDeleteChapter,
  useUpdateChapter,
  usePublishChapter,
  useArchiveChapter,
  useAdminChapterDetail,
  useAddQuestionBlock,
  useDeleteQuestionBlock,
  useReorderQuestionBlocks,
  useAdminQuestions,
} from "@/features/admin/use-admin-content";
import type { AdminQuestionItem } from "@/features/admin/admin-content-service";
import type { ChapterDetail } from "@/features/admin/admin-chapters-service";
import { contentFingerprint } from "@/features/admin/theory/theory-contract";
import { useAdminUnsavedChanges } from "@/features/admin/foundation/use-admin-unsaved-changes";
import { AdminLeaveDialog } from "@/features/admin/foundation/components/admin-leave-dialog";
import { adminFailure } from "@/features/admin/foundation/admin-errors";
import styles from "@/app/admin/chapters/admin-chapters.module.css";

function ChapterStatusBadge({ status }: { status: string }) {
  if (status === "PUBLISHED") {
    return (
      <Badge variant="secondary" className="bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
        Đã xuất bản
      </Badge>
    );
  }
  if (status === "ARCHIVED") {
    return (
      <Badge variant="secondary" className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
        Đã lưu trữ
      </Badge>
    );
  }
  if (status === "HIDDEN") {
    return (
      <Badge variant="secondary" className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
        Đang ẩn
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" className="bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
      Bản nháp
    </Badge>
  );
}

export function ChaptersWorkspace() {
  const { data: chapters = [], isLoading, isError: chaptersError, refetch: reloadChapters } = useAdminChapters();
  const createMutation = useCreateChapter();
  const deleteMutation = useDeleteChapter();

  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const activeChapter = chapters.find((c) => c.id === selectedChapterId) || chapters[0];
  const updateMutation = useUpdateChapter(activeChapter?.id || "");
  const publishChapterMutation = usePublishChapter(activeChapter?.id || "");
  const archiveChapterMutation = useArchiveChapter(activeChapter?.id || "");
  const [isCreating, setIsCreating] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [editFingerprint, setEditFingerprint] = useState("");
  const [isEditingInfo, setIsEditingInfo] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");

  const {
    data: chapterDetail,
    isLoading: isLoadingDetail,
    isError: detailError,
    error: detailFailure,
    refetch: reloadDetail,
  } = useAdminChapterDetail(activeChapter?.id || null);

  const addQuestionMutation = useAddQuestionBlock(activeChapter?.id || "");
  const deleteQuestionMutation = useDeleteQuestionBlock(activeChapter?.id || "");
  const reorderQuestionsMutation = useReorderQuestionBlocks(activeChapter?.id || "");

  const { data: bankQuestions = [], isLoading: isLoadingQuestions, isError: questionsError } = useAdminQuestions();
  const [isAddingQuestion, setIsAddingQuestion] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const editable = (chapterDetail?.status === "DRAFT" || chapterDetail?.status === "PUBLISHED") && !detailError;
  const busy =
    updateMutation.isPending ||
    publishChapterMutation.isPending ||
    archiveChapterMutation.isPending ||
    addQuestionMutation.isPending ||
    deleteQuestionMutation.isPending ||
    reorderQuestionsMutation.isPending;
  const dirty =
    (isCreating && Boolean(newTitle || newDescription)) ||
    (isEditingInfo && (editTitle !== activeChapter?.title || editDescription !== (activeChapter?.description || "")));
  const leave = useAdminUnsavedChanges(dirty, busy || createMutation.isPending);
  const closeCreate = () => leave.requestLeave(() => { setIsCreating(false); setNewTitle(""); setNewDescription(""); });
  const closeEdit = () => leave.requestLeave(() => setIsEditingInfo(false));
  const [creationUncertain, setCreationUncertain] = useState(false);

  const handleCreate = () => {
    if (createMutation.isPending || creationUncertain) return;
    if (!newTitle.trim()) {
      toast.error("Vui lòng nhập tên chương");
      return;
    }
    createMutation.mutate(
      { title: newTitle, description: newDescription, status: "DRAFT" },
      {
        onSuccess: () => {
          toast.success("Đã tạo chương mới thành công!");
          setIsCreating(false);
          setNewTitle("");
          setNewDescription("");
        },
        onError: (error) => {
          if (!(error && typeof error === "object" && "status" in error && typeof error.status === "number" && error.status < 500)) {
            setCreationUncertain(true);
          }
          toast.error(adminFailure(error, "Chưa xác nhận tạo chương. Nội dung được giữ lại.").message);
        },
      }
    );
  };

  const handleDelete = (id: string, title: string) => {
    if (!window.confirm(`Bạn có chắc muốn xóa chương "${title}"?`)) return;
    setDeletingId(id);
    deleteMutation.mutate(id, {
      onSuccess: () => {
        toast.success("Đã xóa chương thành công.");
        setDeletingId(null);
        if (selectedChapterId === id) setSelectedChapterId(null);
      },
      onError: () => {
        toast.error("Xóa chương thất bại.");
        setDeletingId(null);
      },
    });
  };

  const handleAddQuestion = (question: AdminQuestionItem) => {
    if (!activeChapter || !editable || busy) return;
    addQuestionMutation.mutate(
      { questionId: question.rawId, title: question.title, status: "DRAFT" },
      {
        onSuccess: () => {
          toast.success("Đã thêm câu hỏi vào chương!");
          setIsAddingQuestion(false);
        },
        onError: () => {
          toast.error("Thêm câu hỏi thất bại.");
        },
      }
    );
  };

  const handleRemoveQuestion = (blockId: string) => {
    if (!editable || busy || !window.confirm("Loại bỏ câu hỏi này khỏi chương?")) return;
    deleteQuestionMutation.mutate(blockId, {
      onSuccess: () => toast.success("Đã loại bỏ câu hỏi."),
    });
  };

  const handleMove = (index: number, direction: "up" | "down") => {
    if (!editable || busy || !chapterDetail || !chapterDetail.questionBlocks) return;
    const blocks = [...chapterDetail.questionBlocks];
    if (direction === "up" && index > 0) {
      [blocks[index - 1], blocks[index]] = [blocks[index], blocks[index - 1]];
    } else if (direction === "down" && index < blocks.length - 1) {
      [blocks[index], blocks[index + 1]] = [blocks[index + 1], blocks[index]];
    } else {
      return;
    }

    const reorderPayload = blocks.map((b, i) => ({ id: b.id, sortOrder: i }));
    reorderQuestionsMutation.mutate(
      { items: reorderPayload, expectedFingerprint: contentFingerprint(chapterDetail) },
      { onSuccess: () => toast.success("Đã cập nhật thứ tự.") }
    );
  };

  const filteredQuestions = bankQuestions.filter(
    (q) =>
      q.status === "PUBLISHED" &&
      q.title.toLowerCase().includes(searchQuery.toLowerCase()) &&
      !chapterDetail?.questionBlocks?.some((b) => b.questionId === q.rawId)
  );

  const handleOpenEditInfo = () => {
    if (activeChapter && editable && !busy) {
      setEditFingerprint(contentFingerprint(chapterDetail));
      setEditTitle(chapterDetail!.title);
      setEditDescription(chapterDetail!.description || "");
      setIsEditingInfo(true);
    }
  };

  const handleSaveEditInfo = () => {
    if (!editTitle.trim()) {
      toast.error("Vui lòng nhập tên chương");
      return;
    }
    if (activeChapter && editable && !busy) {
      updateMutation.mutate(
        { title: editTitle, description: editDescription, status: "DRAFT", expectedFingerprint: editFingerprint },
        {
          onSuccess: () => {
            toast.success("Đã cập nhật thông tin chương");
            setIsEditingInfo(false);
          },
          onError: (error) => toast.error(adminFailure(error, "Cập nhật thất bại, nội dung được giữ lại.").message),
        }
      );
    }
  };

  return (
    <div className={styles.workspaceShell} data-testid="admin-chapters">
      <AdminLeaveDialog open={leave.leaveOpen} onCancel={leave.cancelLeave} onLeave={leave.confirmLeave} />
      {creationUncertain && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-[14.5px]/6 text-amber-900">
          Chưa xác nhận được việc tạo chương. Vui lòng kiểm tra danh sách trước khi thử lại.
        </p>
      )}
      {chaptersError && (
        <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-[15px]/6 text-destructive">
          Không thể tải danh sách chương tự tạo. Vui lòng thử lại hoặc kiểm tra quyền truy cập.
        </p>
      )}

      <div className={styles.toolbarBar}>
        <div>
          <h2 className="text-[16px] font-bold text-foreground">Chương biên soạn</h2>
          <p className="mt-0.5 text-[14px]/5 text-muted-foreground">
            Quản lý cấu trúc chương tùy chỉnh và sắp xếp câu hỏi thuộc từng chương.
          </p>
        </div>
        <AdminCan resource="chapters" action="create">
          <Button variant={isCreating ? "outline" : "default"} onClick={() => (isCreating ? closeCreate() : setIsCreating(true))} className="gap-2">
            <Plus className="h-4 w-4" /> {isCreating ? "Đóng biểu mẫu" : "Tạo chương mới"}
          </Button>
        </AdminCan>
      </div>

      {isCreating && (
        <section className={styles.createCard}>
          <div className={styles.createCardHeader}>
            <h3 className="flex items-center gap-2 text-base font-bold">
              <Sparkles className="h-4 w-4 text-primary" /> Thêm chương học mới
            </h3>
          </div>
          <div className={styles.createCardBody}>
            <div className="space-y-1.5">
              <label className="text-[14px]/5 font-semibold text-muted-foreground">Tên chương *</label>
              <Input
                disabled={createMutation.isPending || creationUncertain}
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="VD: Chương 1: Quy tắc giao thông đường bộ"
                className="bg-background"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[14px]/5 font-semibold text-muted-foreground">Mô tả chương</label>
              <Input
                disabled={createMutation.isPending || creationUncertain}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="Nhập mô tả cho chương này..."
                className="bg-background"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button variant="outline" size="sm" onClick={closeCreate}>
                Hủy
              </Button>
              <AdminCan resource="chapters" action="create">
                <Button size="sm" onClick={handleCreate} disabled={createMutation.isPending || creationUncertain}>
                  {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Lưu bản nháp"}
                </Button>
              </AdminCan>
            </div>
          </div>
        </section>
      )}

      <div className={styles.workspaceGrid}>
        <section className={`${styles.workspaceSidebar} ${styles.panelCard}`}>
          <div className={styles.listHeader}>
            <div className={styles.listHeaderTitle}>
              <FolderTree className="h-4 w-4" aria-hidden="true" />
              <span>Danh sách chương ({isLoading || chaptersError ? "—" : chapters.length})</span>
            </div>
          </div>
          <div className={styles.listBody}>
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)
            ) : chaptersError ? (
              <Button variant="outline" onClick={() => void reloadChapters()}>
                Thử lại
              </Button>
            ) : chapters.length === 0 ? (
              <p className="py-6 text-center text-[14px]/5 text-muted-foreground">Chưa có chương nào trong hệ thống.</p>
            ) : (
              chapters.map((chapter) => {
                const isSelected = activeChapter?.id === chapter.id;
                return (
                  <div
                    key={chapter.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    onClick={() => leave.requestLeave(() => { setSelectedChapterId(chapter.id); setIsEditingInfo(false); })}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget) return;
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        leave.requestLeave(() => { setSelectedChapterId(chapter.id); setIsEditingInfo(false); });
                      }
                    }}
                    className={`${styles.chapterListItem} ${isSelected ? styles.selectedChapter : styles.unselectedChapter}`}
                  >
                    <div className={styles.chapterItemTop}>
                      <FolderTree className="h-4 w-4" aria-hidden="true" />
                      <p className={styles.chapterItemTitle}>{chapter.title}</p>
                    </div>
                    <div className={styles.chapterItemMeta}>
                      <ChapterStatusBadge status={chapter.status} />
                      <AdminCan resource="chapters" action="delete">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          disabled={deletingId === chapter.id || chapter.status !== "DRAFT"}
                          title={chapter.status !== "DRAFT" ? "Chỉ có thể xóa chương đang ở trạng thái bản nháp" : "Xóa chương"}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(chapter.id, chapter.title);
                          }}
                        >
                          {deletingId === chapter.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                        </Button>
                      </AdminCan>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className={`${styles.workspaceMain} ${styles.panelCard}`}>
          <div className={styles.detailHeader}>
            <div className={styles.detailTitleRow}>
              <h3 className={styles.detailTitle}>
                {activeChapter ? activeChapter.title : "Chọn chương để xem chi tiết"}
              </h3>
              {activeChapter && editable && (
                <AdminCan resource="chapters" action="update">
                  <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0 text-muted-foreground hover:text-primary" onClick={handleOpenEditInfo}>
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                </AdminCan>
              )}
            </div>
            {activeChapter && (
              <div className={styles.chapterActions}>
                <AdminCan resource="chapters" action="update">
                  {activeChapter.status !== "PUBLISHED" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => publishChapterMutation.mutate(undefined, {
                        onSuccess: () => toast.success("Đã xuất bản chương & đồng bộ dữ liệu sang Practice!"),
                        onError: (err) => toast.error(adminFailure(err, "Xuất bản chương thất bại.").message),
                      })}
                      className="gap-1.5 text-emerald-700"
                    >
                      {publishChapterMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                      Xuất bản chương
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => {
                        if (!window.confirm("Lưu trữ chương này? Chương sẽ ngừng sử dụng cho các bản đồng bộ mới.")) return;
                        archiveChapterMutation.mutate(undefined, {
                          onSuccess: () => toast.success("Đã lưu trữ chương & đồng bộ sang Practice."),
                          onError: (err) => toast.error(adminFailure(err, "Lưu trữ chương thất bại.").message),
                        });
                      }}
                      className="gap-1.5 text-amber-700"
                    >
                      {archiveChapterMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />}
                      Lưu trữ chương
                    </Button>
                  )}
                </AdminCan>
                <AdminCan resource="chapters" action="update">
                  <Button size="sm" onClick={() => setIsAddingQuestion(true)} className="gap-2" disabled={!editable || busy}>
                    <Plus className="h-4 w-4" /> Thêm câu hỏi
                  </Button>
                </AdminCan>
              </div>
            )}
          </div>

          <div className={styles.detailBody}>
            {activeChapter ? (
              <>
                {isEditingInfo ? (
                  <div className={styles.editCard}>
                    <div className="space-y-1.5">
                      <label className="text-[14px]/5 font-semibold text-muted-foreground">Tên chương</label>
                      <Input disabled={busy} value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[14px]/5 font-semibold text-muted-foreground">Mô tả chương</label>
                      <Input disabled={busy} value={editDescription} onChange={(e) => setEditDescription(e.target.value)} />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" size="sm" onClick={closeEdit}>Hủy</Button>
                      <AdminCan resource="chapters" action="update">
                        <Button size="sm" onClick={handleSaveEditInfo} disabled={!editable || busy}>
                          {updateMutation.isPending ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
                          Lưu thay đổi
                        </Button>
                      </AdminCan>
                    </div>
                  </div>
                ) : (
                  <div className={styles.descriptionCard}>
                    <span className={styles.descriptionLabel}>
                      <FileText className="h-3.5 w-3.5" /> Mô tả chương
                    </span>
                    <p className="text-[15px]/6 leading-relaxed text-foreground">
                      {activeChapter.description || "Chưa có mô tả."}
                    </p>
                  </div>
                )}

                <div className={styles.questionSection}>
                  <div className={styles.questionSectionHead}>
                    <h3>Danh sách câu hỏi trong chương</h3>
                    {chapterDetail?.questionBlocks && (
                      <Badge variant="outline">{chapterDetail.questionBlocks.length} câu</Badge>
                    )}
                  </div>
                  {isLoadingDetail ? (
                    <Skeleton className="h-24 w-full rounded-xl" />
                  ) : detailError ? (
                    <p role="alert" className="text-[15px]/6 text-destructive">
                      {adminFailure(detailFailure, "Không tải được liên kết của chương.").message}{" "}
                      <Button variant="outline" size="sm" onClick={() => void reloadDetail()}>Thử lại</Button>
                    </p>
                  ) : chapterDetail?.questionBlocks?.length === 0 ? (
                    <div className="rounded-xl border border-dashed py-8 text-center text-[15px]/6 text-muted-foreground">
                      Chưa có câu hỏi nào. Bấm &quot;Thêm câu hỏi&quot; để lấy từ Ngân hàng.
                    </div>
                  ) : (
                    <div className={styles.questionBlockList}>
                      {chapterDetail?.questionBlocks?.map((block, index) => (
                        <div key={block.id} className={styles.questionBlock}>
                          <div className="flex shrink-0 flex-col gap-0.5">
                            <AdminCan resource="chapters" action="update">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-5 w-5"
                                onClick={() => handleMove(index, "up")}
                                disabled={!editable || busy || index === 0 || chapterDetail.questionBlocks.some((b) => b.parentId)}
                              >
                                <ArrowUp className="h-3 w-3" />
                              </Button>
                            </AdminCan>
                            <AdminCan resource="chapters" action="update">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-5 w-5"
                                onClick={() => handleMove(index, "down")}
                                disabled={!editable || busy || index === chapterDetail.questionBlocks.length - 1 || chapterDetail.questionBlocks.some((b) => b.parentId)}
                              >
                                <ArrowDown className="h-3 w-3" />
                              </Button>
                            </AdminCan>
                          </div>
                          <span className={styles.questionOrderBadge}>#{index + 1}</span>
                          <p className={styles.questionBlockText}>{block.title}</p>
                          <AdminCan resource="chapters" action="update">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-muted-foreground hover:text-destructive"
                              disabled={!editable || busy || chapterDetail.questionBlocks.some((b) => b.parentId === block.id)}
                              onClick={() => handleRemoveQuestion(block.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AdminCan>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="py-12 text-center text-[15px]/6 text-muted-foreground">
                Vui lòng chọn hoặc tạo chương mới từ danh sách bên trái.
              </div>
            )}
          </div>
        </section>
      </div>

      <Dialog open={isAddingQuestion} onOpenChange={setIsAddingQuestion}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>Chọn câu hỏi từ ngân hàng</DialogTitle>
            <DialogDescription>Chọn câu hỏi bạn muốn thêm vào chương {activeChapter?.title}.</DialogDescription>
          </DialogHeader>

          <Tabs defaultValue="custom" className="mt-2">
            <TabsList className="grid h-auto !w-full grid-cols-2">
              <TabsTrigger value="custom" className="whitespace-normal py-2 text-center">
                Ngân hàng Tùy chỉnh
              </TabsTrigger>
              <TabsTrigger value="official" className="whitespace-normal py-2 text-center">
                Ngân hàng chuẩn theo hạng
              </TabsTrigger>
            </TabsList>

            <TabsContent value="custom" className="space-y-4 pt-4">
              {questionsError && (
                <p role="alert" className="rounded-lg border border-destructive/30 p-3 text-[15px]/6 text-destructive">
                  Không thể tải danh sách câu hỏi để lựa chọn. Vui lòng thử lại.
                </p>
              )}
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Tìm kiếm câu hỏi tùy chỉnh..."
                  className="pl-9"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-2">
                {isLoadingQuestions ? (
                  <div className="flex items-center justify-center py-8">
                    <Loader2 className="h-6 w-6 animate-spin text-primary" />
                  </div>
                ) : filteredQuestions.length === 0 ? (
                  <div className="py-8 text-center text-muted-foreground">Không tìm thấy câu hỏi phù hợp.</div>
                ) : (
                  filteredQuestions.map((q) => (
                    <div
                      key={q.rawId}
                      className="flex flex-col justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-accent/50 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-[15px]/6 font-medium">{q.title}</p>
                        <div className="mt-1 flex items-center gap-2">
                          <Badge variant="outline" className="text-[14px]/5">{q.id}</Badge>
                          <Badge variant="secondary" className="text-[14px]/5">{adminQuestionTypeLabel(q.type)}</Badge>
                          {q.isCritical && <Badge variant="destructive" className="text-[14px]/5">Điểm liệt</Badge>}
                        </div>
                      </div>
                      <AdminCan resource="chapters" action="update">
                        <Button size="sm" onClick={() => handleAddQuestion(q)} disabled={!editable || busy}>
                          Thêm
                        </Button>
                      </AdminCan>
                    </div>
                  ))
                )}
              </div>
            </TabsContent>

            <TabsContent value="official" className="pt-4">
              <OfficialQuestionsSelector
                chapterDetail={chapterDetail}
                onAdd={handleAddQuestion}
                isPending={addQuestionMutation.isPending}
              />
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function OfficialQuestionsSelector({
  chapterDetail,
  onAdd,
  isPending,
}: {
  chapterDetail: ChapterDetail | null | undefined;
  onAdd: (q: AdminQuestionItem) => void;
  isPending: boolean;
}) {
  return (
    <OfficialBankBrowser
      view="questions"
      compact
      showVersionLink={false}
      isPicking={isPending}
      excludedIds={(chapterDetail?.questionBlocks ?? []).map((block) => block.questionId ?? "").filter(Boolean)}
      onPick={(question) =>
        onAdd({
          id: `#Q-${question.id.slice(0, 6)}`,
          rawId: question.id,
          title: question.content,
          type: "Trắc nghiệm",
          program: "Ngân hàng câu hỏi chuẩn",
          status: "PUBLISHED",
        })
      }
    />
  );
}
