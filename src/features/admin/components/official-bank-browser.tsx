"use client";
import { adminStatusLabel } from "@/features/admin/foundation/admin-ui-labels";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, ChevronLeft, ChevronRight, GitBranch, History, Loader2, Pencil, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MediaImage } from "@/components/ui/media-image";
import { useLicenseCatalog } from "@/features/license/use-license";
import { fetchOfficialBank, fetchOfficialBankDetails, type OfficialBankQuestion } from "../official-bank-service";
import { fetchQuestionVersionsApi, type ContentQuestionRecord } from "../admin-content-service";
import { useKafkaBackfill, useReviseQuestion } from "../use-admin-content";
import { useAdminAccess } from "../foundation/admin-access-provider";
import { AdminPageState } from "../foundation/components/admin-page-state";
import { adminFailure } from "../foundation/admin-errors";
import styles from "@/features/admin/questions/admin-questions.module.css";

interface Props { view?: "questions" | "chapters"; onPick?: (question: OfficialBankQuestion) => void; excludedIds?: string[]; isPicking?: boolean; selectionBankVersion?: string; showVersionLink?: boolean; questionsView?: boolean; chapterVersionHref?: string }

interface ReviseOptionDraft {
  content: string;
  isCorrect: boolean;
}

export function OfficialBankBrowser({ view = "questions", onPick, excludedIds = [], isPicking = false, selectionBankVersion, showVersionLink = true, questionsView = false, chapterVersionHref }: Props) {
  const { access, can, error } = useAdminAccess();
  const router = useRouter();
  const queryClient = useQueryClient();
  const catalog = useLicenseCatalog();
  const refined = questionsView || Boolean(chapterVersionHref);
  const [selectedLicense, setSelectedLicense] = useState<string | null>(null);
  const defaultLicense = catalog.data?.find((item) => item.code === "A")?.code ?? catalog.data?.[0]?.code ?? "";
  const license = selectedLicense ?? defaultLicense;
  const [chapterId, setChapter] = useState(""); const [search, setSearch] = useState("");
  const [critical, setCritical] = useState(false); const [hasMedia, setHasMedia] = useState(false); const [page, setPage] = useState(0);
  const selected = catalog.data?.find((item) => item.code === license); const bankVersion = selected?.bankVersion ?? "";
  const bank = useQuery({ queryKey: ["admin", "official-bank", access?.actorId, license, bankVersion], queryFn: ({ signal }) => fetchOfficialBank(bankVersion, license, signal), enabled: !error && can("questions", "read") && Boolean(license && bankVersion), retry: false, staleTime: 0 });
  const eligible = useMemo(() => (bank.data?.questions ?? []).filter((q) => (!chapterId || q.chapterIds.includes(chapterId)) && (!critical || q.isCritical) && (!hasMedia || q.mediaFileIds.length > 0)), [bank.data, chapterId, critical, hasMedia]);
  const pageSize = 40, totalPages = Math.ceil(eligible.length / pageSize), currentPage = Math.min(page, Math.max(0, totalPages - 1));
  const metadata = eligible.slice(currentPage * pageSize, (currentPage + 1) * pageSize);
  const details = useQuery({
    queryKey: ["admin", "official-bank-page", access?.actorId, license, bankVersion, chapterId, critical, hasMedia, currentPage, metadata.map((q) => `${q.id}:${q.contentVersion}`)],
    queryFn: ({ signal }) => fetchOfficialBankDetails({ ...bank.data!, questions: metadata }, signal),
    enabled: !error && bank.isSuccess && !bank.isFetching && metadata.length > 0,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  const questions = (details.data?.questions ?? []).filter((q) => `${q.content} ${q.id}`.toLocaleLowerCase("vi-VN").includes(search.trim().toLocaleLowerCase("vi-VN")));
  const excluded = new Set(excludedIds);
  const reset = () => { setChapter(""); setPage(0); setSearch(""); setCritical(false); setHasMedia(false); };

  const canUpdate = !onPick && can("questions", "update");
  const reviseMutation = useReviseQuestion();
  const backfillMutation = useKafkaBackfill();

  const [revising, setRevising] = useState<OfficialBankQuestion | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editExplanation, setEditExplanation] = useState("");
  const [editOptions, setEditOptions] = useState<ReviseOptionDraft[]>([]);
  const [publishNow, setPublishNow] = useState(true);

  const [historyQuestionId, setHistoryQuestionId] = useState<string | null>(null);
  const [historyRows, setHistoryRows] = useState<ContentQuestionRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const openRevise = (q: OfficialBankQuestion) => {
    setRevising(q);
    setEditContent(q.content);
    setEditExplanation(q.explanation ?? "");
    setEditOptions(q.options.map((o) => ({ content: o.text, isCorrect: Boolean(o.isCorrect) })));
    setPublishNow(true);
  };

  const handleSubmitRevise = () => {
    if (!revising || reviseMutation.isPending) return;
    if (!editContent.trim()) {
      toast.error("Vui lòng nhập nội dung câu hỏi.");
      return;
    }
    if (editOptions.length < 2 || !editOptions.some((o) => o.isCorrect) || editOptions.some((o) => !o.content.trim())) {
      toast.error("Cần ít nhất 2 đáp án hợp lệ và tối thiểu 1 đáp án đúng.");
      return;
    }
    reviseMutation.mutate(
      {
        id: revising.id,
        payload: {
          content: editContent.trim(),
          explanation: editExplanation.trim(),
          options: editOptions.map((o, idx) => ({ content: o.content.trim(), isCorrect: o.isCorrect, sortOrder: idx })),
          publishImmediately: publishNow,
        },
      },
      {
        onSuccess: async (created) => {
          setRevising(null);
          await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank"] });
          await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank-page"] });
          if (publishNow) {
            toast.success("Đã lưu trữ bản cũ, xuất bản bản mới và đồng bộ qua Kafka sang Practice!");
          } else {
            toast.success("Đã chuyển bản cũ sang Lưu trữ và tạo bản nháp mới. Đang mở trang chỉnh sửa chi tiết...");
            router.push(`/admin/questions/edit/${created.id}`);
          }
        },
        onError: (err) => {
          toast.error(adminFailure(err, "Tạo phiên bản câu hỏi thất bại.").message);
        },
      }
    );
  };

  const openHistory = async (qId: string) => {
    setHistoryQuestionId(qId);
    setHistoryLoading(true);
    try {
      const rows = await fetchQuestionVersionsApi(qId);
      setHistoryRows(rows);
    } catch (err) {
      toast.error(adminFailure(err, "Không tải được lịch sử phiên bản câu hỏi.").message);
      setHistoryRows([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleBackfill = () => {
    backfillMutation.mutate(undefined, {
      onSuccess: (report) => {
        toast.success(`Đã đẩy ${report.chaptersSent} chương & ${report.questionsSent} câu hỏi qua Kafka (${report.topic}).`);
      },
      onError: (err) => {
        toast.error(adminFailure(err, "Đồng bộ Kafka thất bại.").message);
      },
    });
  };

  return <div className="space-y-5">
    <section className={refined ? styles.browserCard : "space-y-4 rounded-2xl border bg-card p-5 shadow-sm"}>
      <div className={refined ? styles.browserHeader : "flex flex-wrap items-start justify-between gap-3"}>
        <div>
          <h3 className={refined ? "text-[18px] font-bold" : undefined}>{view === "chapters" ? "Chương ngân hàng chuẩn" : "Ngân hàng câu hỏi chuẩn"}</h3>
          <p className={refined ? styles.browserDescription : "mt-2 text-[15px]/6 text-muted-foreground"}>
            {view === "chapters"
              ? "Xem chương và câu hỏi theo từng hạng GPLX."
              : "Sửa từng câu theo phiên bản riêng (bản cũ chuyển Lưu trữ, bản mới tự động đồng bộ qua Kafka sang Practice)."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canUpdate && (
            <Button type="button" size="sm" variant="outline" onClick={handleBackfill} disabled={backfillMutation.isPending} className="gap-1.5">
              {backfillMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
              Đồng bộ Kafka toàn bộ
            </Button>
          )}
          {showVersionLink && (
            <Button asChild size="sm" variant="outline">
              <Link href="/admin/questions/banks"><GitBranch className="size-4" />Phiên bản & Bản nháp</Link>
            </Button>
          )}
        </div>
      </div>
      <div className={chapterVersionHref ? "grid items-end gap-4 md:grid-cols-2" : refined ? styles.filtersGrid : "grid items-end gap-4 md:grid-cols-2 xl:grid-cols-3"}>
        <label className="flex flex-col gap-2 text-[15px] font-medium">Hạng GPLX<select aria-label="Hạng GPLX của ngân hàng" className={refined ? styles.select : "h-11 rounded-lg border bg-background px-3"} value={license} disabled={!catalog.isSuccess} onChange={(e) => { setSelectedLicense(e.target.value); reset(); }}><option value="">Chọn hạng GPLX</option>{catalog.data?.map((item) => <option key={item.code} value={item.code}>{item.code} — {item.title}</option>)}</select></label>
        <label className="flex flex-col gap-2 text-[15px] font-medium">{refined ? "Phiên bản áp dụng" : "Phiên bản theo danh mục hạng"}{refined ? <span className={styles.readonlyVersion} aria-label="Phiên bản ngân hàng chuẩn">{bankVersion || "Chọn hạng trước"}</span> : <select aria-label="Phiên bản ngân hàng chuẩn" className="h-11 rounded-lg border bg-background px-3" value={bankVersion} disabled={!selected} onChange={() => { }}><option value={bankVersion}>{bankVersion || "Chọn hạng trước"}</option></select>}</label>
        {chapterVersionHref ? (
          <div className="flex w-full flex-wrap items-end gap-4 md:col-span-2">
            <label className="flex min-w-[220px] flex-1 flex-col gap-2 text-[15px] font-medium">
              Tìm trong trang đang xem
              <div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input className={styles.browserInput} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm nội dung câu hỏi" /></div>
            </label>
            <Button asChild variant="outline" className="ml-auto h-11 shrink-0 whitespace-nowrap rounded-xl border-[#d9deea] px-5 font-semibold">
              <Link href={chapterVersionHref}><GitBranch aria-hidden="true" className="size-4" />Phiên bản chương</Link>
            </Button>
          </div>
        ) : (
          <label className="flex flex-col gap-2 text-[15px] font-medium">Tìm trong trang đang xem<div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input className={refined ? styles.browserInput : "h-11 pl-9"} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nội dung hoặc mã câu hỏi" /></div></label>
        )}
      </div>
      <div className={refined ? styles.checkboxRow : "flex flex-wrap gap-5 text-[14px]/6"}><label className="flex items-center gap-2"><input type="checkbox" checked={critical} onChange={(e) => { setCritical(e.target.checked); setPage(0); setSearch(""); }} />Chỉ câu điểm liệt theo hạng</label><label className="flex items-center gap-2"><input type="checkbox" checked={hasMedia} onChange={(e) => { setHasMedia(e.target.checked); setPage(0); setSearch(""); }} />Chỉ câu có ảnh minh họa</label></div>
      {catalog.isError && <AdminPageState state="error" title="Không tải được danh mục hạng GPLX" error={catalog.error} onRetry={() => void catalog.refetch()} />}
      {selected && !selected.bankCountsMatch && <p role="alert" className="text-[14px]/6 text-amber-800">{refined ? "Số lượng câu hỏi của hạng này chưa khớp. Vui lòng kiểm tra trước khi sử dụng." : "Danh mục cho biết số câu chưa khớp chính sách của hạng. Chưa xác nhận ngân hàng đủ điều kiện sử dụng."}</p>}
      {bank.data && <div className={refined ? styles.browserStats : "flex flex-wrap gap-3 rounded-xl bg-muted/40 p-3 text-[15px]/6"}><span><strong>{bank.data.questions.length}</strong> câu thuộc hạng {bank.data.licenseClass}</span><span>{bank.data.chapters.length} chương</span><span>{bank.data.questions.filter((q) => q.isCritical).length} câu điểm liệt</span><span>{eligible.length} câu theo bộ lọc</span></div>}
      {!refined && <p className="text-[14px]/6 text-muted-foreground">Mỗi trang hiển thị tối đa 40 câu hỏi. Ô tìm kiếm áp dụng cho trang đang xem.</p>}
    </section>
    {bank.isError ? <AdminPageState state="error" error={bank.error} onRetry={() => void bank.refetch()} /> : bank.isLoading ? <AdminPageState state="loading" title="Đang đọc ngân hàng chuẩn" /> : bank.data && <div className={refined ? styles.browserBody : "grid gap-4 lg:grid-cols-[250px_minmax(0,1fr)]"}>
      <aside className={refined ? styles.chapterAside : "h-fit space-y-2 rounded-2xl border bg-card p-3"}><h4 className={refined ? styles.chapterTitle : "p-2 text-[16px] font-semibold"}>{view === "chapters" ? "Chương chuẩn" : "Lọc theo chương"}</h4><Button type="button" variant={!chapterId ? "secondary" : "ghost"} className="w-full justify-start" onClick={() => { setChapter(""); setPage(0); setSearch(""); }}>Tất cả chương</Button>{bank.data.chapters.map((c) => <Button key={c.id} type="button" variant={chapterId === c.id ? "secondary" : "ghost"} className="w-full justify-start" onClick={() => { setChapter(c.id); setPage(0); setSearch(""); }}><BookOpen className="size-4" />{c.title}</Button>)}</aside>
      <section className={refined ? styles.questionPanel : "min-w-0 space-y-4 rounded-2xl border bg-card p-4 shadow-sm"}>
        {details.isError ? <AdminPageState state="error" title={refined ? "Không tải được câu hỏi" : "Thông tin câu hỏi chưa đồng nhất"} error={details.error} onRetry={() => { void bank.refetch().then((res) => res.isSuccess ? details.refetch() : undefined); }} /> : metadata.length > 0 && (bank.isFetching || details.isPending) ? <AdminPageState state="loading" title="Đang tải trang câu hỏi" /> : questions.length === 0 ? <AdminPageState state="empty" title={search ? "Không có kết quả trong trang này" : "Chưa có câu theo bộ lọc"} /> : questions.map((q) => <article key={q.id} className={refined ? styles.questionArticle : "space-y-3 rounded-xl border p-4"}>
          <div className={refined ? styles.questionMeta : "flex flex-wrap items-center justify-between gap-2"}>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{adminStatusLabel(q.status)}</Badge>
              {q.isCritical && <Badge variant="destructive">Điểm liệt</Badge>}
              {!refined && <span className="break-all text-[14px]/5 text-muted-foreground">Mã nội dung: {q.id}</span>}
            </div>
            {canUpdate && (
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => void openHistory(q.id)} className="gap-1.5">
                  <History className="size-3.5" />Lịch sử
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => openRevise(q)} className="gap-1.5">
                  <Pencil className="size-3.5" />Sửa (Tạo phiên bản mới)
                </Button>
              </div>
            )}
          </div>
          <p className={refined ? styles.questionContent : "text-[16px]/7 font-medium"}>{q.content}</p>
          {q.mediaFileIds.map((id) => <MediaImage key={id} src={id} alt="Minh họa câu hỏi" className="mx-auto max-h-56 max-w-full rounded-lg border object-contain" />)}
          <div className={refined ? styles.optionsGrid : "grid gap-2"}>{q.options.map((o, i) => <p key={o.id} className={refined ? `${styles.optionItem} ${o.isCorrect ? styles.optionCorrect : ""}` : `rounded-lg border px-3 py-2 text-[15px]/6 ${o.isCorrect ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200" : "bg-muted/20"}`}><strong>{String.fromCharCode(65 + i)}. </strong>{o.text}{o.isCorrect ? " ✓" : ""}</p>)}</div>
          {q.explanation && <p className="rounded-lg bg-primary/5 p-3 text-[15px]/6"><strong>Giải thích: </strong>{q.explanation}</p>}
          {!refined && <details className="text-[14px]/5 text-muted-foreground"><summary className="cursor-pointer">Thông tin đối chiếu</summary><p className="mt-2 break-all">Mã kiểm tra nội dung: {q.contentVersion}</p></details>}
          {onPick && <Button type="button" size="sm" disabled={isPicking || excluded.has(q.id) || selectionBankVersion !== bankVersion} onClick={() => { if (selectionBankVersion === bankVersion && !excluded.has(q.id)) onPick(q); }}>{excluded.has(q.id) ? "Đã được chọn" : selectionBankVersion !== bankVersion ? "Chưa thể thêm vào phiên bản này" : "Chọn câu nguồn"}</Button>}
        </article>)}
        {totalPages > 0 && <div className="flex items-center justify-end gap-3"><Button type="button" size="sm" variant="outline" disabled={currentPage === 0 || details.isFetching} onClick={() => { setPage(currentPage - 1); setSearch(""); }} aria-label="Trang câu hỏi trước"><ChevronLeft className="size-4" /></Button><span className="text-[14px]">Trang {currentPage + 1} / {totalPages}</span><Button type="button" size="sm" variant="outline" disabled={currentPage + 1 >= totalPages || details.isFetching} onClick={() => { setPage(currentPage + 1); setSearch(""); }} aria-label="Trang câu hỏi tiếp theo"><ChevronRight className="size-4" /></Button></div>}
      </section>
    </div>}

    <Dialog open={Boolean(revising)} onOpenChange={(open) => !open && setRevising(null)}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Sửa câu hỏi &amp; Tạo phiên bản mới</DialogTitle>
          <DialogDescription>
            Phiên bản hiện tại sẽ tự chuyển sang Lưu trữ (ARCHIVED) và tạo phiên bản mới cho riêng câu hỏi này (không nhân bản cả 600 câu).
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <label className="block space-y-1.5 text-sm font-medium">
            <span>Nội dung câu hỏi</span>
            <Textarea value={editContent} onChange={(e) => setEditContent(e.target.value)} className="min-h-[96px]" />
          </label>
          <div className="space-y-2">
            <span className="block text-sm font-medium">Đáp án</span>
            {editOptions.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2 rounded-lg border p-2.5">
                <input
                  type="radio"
                  name="revise-correct-opt"
                  checked={opt.isCorrect}
                  onChange={() => setEditOptions((prev) => prev.map((item, i) => ({ ...item, isCorrect: i === idx })))}
                />
                <span className="w-5 text-sm font-bold">{String.fromCharCode(65 + idx)}.</span>
                <Input
                  value={opt.content}
                  onChange={(e) => setEditOptions((prev) => prev.map((item, i) => i === idx ? { ...item, content: e.target.value } : item))}
                />
              </div>
            ))}
          </div>
          <label className="block space-y-1.5 text-sm font-medium">
            <span>Giải thích đáp án</span>
            <Textarea value={editExplanation} onChange={(e) => setEditExplanation(e.target.value)} className="min-h-[72px]" />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={publishNow} onChange={(e) => setPublishNow(e.target.checked)} />
            <span>Xuất bản ngay phiên bản mới và đồng bộ qua Kafka sang Practice (nếu bỏ chọn sẽ lưu Bản nháp để sửa ảnh/chi tiết thêm)</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setRevising(null)}>Hủy</Button>
            <Button type="button" onClick={handleSubmitRevise} disabled={reviseMutation.isPending}>
              {reviseMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
              {publishNow ? "Lưu & Xuất bản bản mới" : "Lưu trữ bản cũ & Tạo bản nháp mới"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>

    <Dialog open={Boolean(historyQuestionId)} onOpenChange={(open) => !open && setHistoryQuestionId(null)}>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Lịch sử phiên bản câu hỏi</DialogTitle>
          <DialogDescription>Theo dõi các phiên bản đã lưu trữ và phiên bản đang xuất bản.</DialogDescription>
        </DialogHeader>
        {historyLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="size-6 animate-spin text-primary" /></div>
        ) : historyRows.length === 0 ? (
          <p className="py-4 text-sm text-muted-foreground">Chưa có bản ghi lịch sử phiên bản.</p>
        ) : (
          <div className="space-y-3">
            {historyRows.map((row) => (
              <div key={row.id} className="space-y-1.5 rounded-xl border p-3.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">
                    Phiên bản V{typeof row.metadata?.questionVersion === "number" ? row.metadata.questionVersion : 1}
                  </span>
                  <Badge variant={row.status === "PUBLISHED" ? "default" : "secondary"}>
                    {adminStatusLabel(row.status)}
                  </Badge>
                </div>
                <p className="text-foreground">{row.content}</p>
                <p className="font-mono text-xs text-muted-foreground">{row.id}</p>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  </div>;
}
