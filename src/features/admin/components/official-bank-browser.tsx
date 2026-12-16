"use client";
import { adminStatusLabel } from "@/features/admin/foundation/admin-ui-labels";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { BookOpen, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, FileSpreadsheet, HelpCircle, History, Info, Loader2, Pencil, RefreshCw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { MediaImage } from "@/components/ui/media-image";
import { useLicenseCatalog } from "@/features/license/use-license";
import { fetchOfficialBank, fetchOfficialBankDetails, type OfficialBankQuestion } from "../official-bank-service";
import {
  clearOfficialBankBrowserCache,
  officialBankCacheKey,
  officialBankPageCacheKey,
  readOfficialBankCache,
  writeOfficialBankCache,
} from "../official-bank-cache";
import { fetchQuestionVersionsApi, type ContentQuestionRecord } from "../admin-content-service";
import { useActivateBankVersion, useBankVersions, useDeleteBankVersion, useKafkaBackfill, useReviseQuestion } from "../use-admin-content";
import { useAdminAccess } from "../foundation/admin-access-provider";
import { AdminPageState } from "../foundation/components/admin-page-state";
import { adminFailure } from "../foundation/admin-errors";
import { CsvQuestionImportDialog } from "./csv-question-import-dialog";
import { QuestionImportGuideDialog } from "./question-import-guide-dialog";
import styles from "@/features/admin/questions/admin-questions.module.css";

interface Props {
  view?: "questions" | "chapters";
  onPick?: (question: OfficialBankQuestion) => void;
  excludedIds?: string[];
  isPicking?: boolean;
  selectionBankVersion?: string;
  showVersionLink?: boolean;
  questionsView?: boolean;
  chapterVersionHref?: string;
  compact?: boolean;
}

interface ReviseOptionDraft {
  content: string;
  isCorrect: boolean;
}

function suggestNextVersion(versions: Array<{ bankVersion: string }>): string {
  const top = versions[0]?.bankVersion ?? "dts-2026-600-v1";
  const match = /^(.*-v)(\d+)$/i.exec(top);
  if (match) {
    return `${match[1]}${Number(match[2]) + 1}`;
  }
  return `${top}-v2`;
}

export function OfficialBankBrowser({
  view = "questions",
  onPick,
  excludedIds = [],
  isPicking = false,
  selectionBankVersion,
  questionsView = false,
  chapterVersionHref,
  compact = false,
}: Props) {
  const { access, can, error } = useAdminAccess();
  const router = useRouter();
  const queryClient = useQueryClient();
  const catalog = useLicenseCatalog();
  const bankVersionsQuery = useBankVersions(!error && can("questions", "read"));
  const refined = (questionsView || Boolean(chapterVersionHref)) && !compact;

  const [selectedLicense, setSelectedLicense] = useState<string | null>(null);
  const [selectedBankVersion, setSelectedBankVersion] = useState<string | null>(null);
  const [csvOpen, setCsvOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  const defaultLicense = catalog.data?.find((item) => item.code === "A")?.code ?? catalog.data?.[0]?.code ?? "";
  const license = selectedLicense ?? defaultLicense;
  const [chapterId, setChapter] = useState("");
  const [search, setSearch] = useState("");
  const [critical, setCritical] = useState(false);
  const [hasMedia, setHasMedia] = useState(false);
  const [page, setPage] = useState(0);
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(null);

  const selected = catalog.data?.find((item) => item.code === license);
  const availableBankVersions = useMemo(() => {
    const list = bankVersionsQuery.data ?? [];
    if (list.length > 0) return list;
    const fallback = selectionBankVersion || selected?.bankVersion || "";
    return fallback ? [{ bankVersion: fallback, status: "PUBLISHED", chapterCount: 6, questionCount: 0 }] : [];
  }, [bankVersionsQuery.data, selectionBankVersion, selected?.bankVersion]);

  const defaultBankVersion =
    selectionBankVersion ||
    availableBankVersions.find((b) => b.status === "PUBLISHED")?.bankVersion ||
    availableBankVersions[0]?.bankVersion ||
    selected?.bankVersion ||
    "";
  const bankVersion = selectedBankVersion ?? defaultBankVersion;
  const selectedBankMeta = availableBankVersions.find((b) => b.bankVersion === bankVersion);
  const isArchivedBank = selectedBankMeta?.status === "ARCHIVED";

  const bankCacheKey = officialBankCacheKey(access?.actorId, license, bankVersion, isArchivedBank);
  const bankCached = useMemo(
    () => (license && bankVersion ? readOfficialBankCache(bankCacheKey) : undefined),
    [bankCacheKey, license, bankVersion]
  );

  const bank = useQuery({
    queryKey: ["admin", "official-bank", access?.actorId, license, bankVersion, isArchivedBank],
    queryFn: async ({ signal }) => {
      const fresh = await fetchOfficialBank(bankVersion, license, signal, isArchivedBank);
      writeOfficialBankCache(bankCacheKey, fresh);
      return fresh;
    },
    enabled: !error && can("questions", "read") && Boolean(license && bankVersion),
    initialData: () => bankCached?.data,
    initialDataUpdatedAt: bankCached?.savedAt,
    retry: false,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const chapterCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const q of bank.data?.questions ?? []) {
      for (const chId of q.chapterIds) {
        counts.set(chId, (counts.get(chId) ?? 0) + 1);
      }
    }
    return counts;
  }, [bank.data]);

  const eligible = useMemo(
    () =>
      (bank.data?.questions ?? []).filter(
        (q) =>
          (!chapterId || q.chapterIds.includes(chapterId)) &&
          (!critical || q.isCritical) &&
          (!hasMedia || q.mediaFileIds.length > 0)
      ),
    [bank.data, chapterId, critical, hasMedia]
  );

  const pageSize = 40;
  const totalPages = Math.ceil(eligible.length / pageSize);
  const currentPage = Math.min(page, Math.max(0, totalPages - 1));
  const metadata = eligible.slice(currentPage * pageSize, (currentPage + 1) * pageSize);

  const versionSig = metadata.map((q) => `${q.id}:${q.contentVersion}`).join(",");
  const pageCacheKey = officialBankPageCacheKey(
    access?.actorId,
    license,
    bankVersion,
    isArchivedBank,
    chapterId,
    critical,
    hasMedia,
    currentPage,
    versionSig
  );
  const pageCached = useMemo(
    () => (bank.isSuccess && metadata.length > 0 ? readOfficialBankCache(pageCacheKey) : undefined),
    [bank.isSuccess, metadata.length, pageCacheKey]
  );

  const details = useQuery({
    queryKey: [
      "admin",
      "official-bank-page",
      access?.actorId,
      license,
      bankVersion,
      isArchivedBank,
      chapterId,
      critical,
      hasMedia,
      currentPage,
      versionSig,
    ],
    queryFn: async ({ signal }) => {
      const fresh = await fetchOfficialBankDetails({ ...bank.data!, questions: metadata }, signal, isArchivedBank);
      writeOfficialBankCache(pageCacheKey, fresh);
      return fresh;
    },
    enabled: !error && bank.isSuccess && !bank.isFetching && metadata.length > 0,
    initialData: () => pageCached?.data,
    initialDataUpdatedAt: pageCached?.savedAt,
    retry: false,
    staleTime: 10 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const questions = (details.data?.questions ?? []).filter((q) =>
    `${q.content} ${q.id}${questionsView && q.displayNo != null ? ` ${q.displayNo}` : ""}`.toLocaleLowerCase("vi-VN").includes(search.trim().toLocaleLowerCase("vi-VN"))
  );
  const excluded = new Set(excludedIds);
  const reset = () => {
    setExpandedQuestionId(null);
    setChapter("");
    setPage(0);
    setSearch("");
    setCritical(false);
    setHasMedia(false);
  };

  const canCreate = !onPick && !compact && can("questions", "create");
  const canUpdate = !onPick && !compact && !isArchivedBank && can("questions", "update");
  const canManageVersions = !onPick && !compact && !selectionBankVersion;
  const reviseMutation = useReviseQuestion();
  const backfillMutation = useKafkaBackfill();
  const activateBankMutation = useActivateBankVersion();
  const deleteBankMutation = useDeleteBankVersion();
  const publishedBankCount = availableBankVersions.filter((b) => b.status === "PUBLISHED").length;
  const canActivateCurrentBank =
    canManageVersions &&
    can("questions", "update") &&
    Boolean(bankVersion) &&
    (isArchivedBank || publishedBankCount > 1);
  const canDeleteCurrentBank =
    canManageVersions &&
    can("questions", "delete") &&
    Boolean(bankVersion) &&
    bankVersion !== "dts-2026-600-v1" &&
    bankVersion !== "legacy-v1" &&
    availableBankVersions.length > 1;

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
          clearOfficialBankBrowserCache();
          await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank"] });
          await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank-page"] });
          if (publishNow) {
            toast.success("Đã lưu trữ bản cũ, xuất bản bản mới và đồng bộ dữ liệu sang Practice!");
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
      onSuccess: async (report) => {
        clearOfficialBankBrowserCache();
        await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank"] });
        await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank-page"] });
        await queryClient.invalidateQueries({ queryKey: ["license", "catalog"] });
        toast.success(`Đã đồng bộ ${report.chaptersSent} chương & ${report.questionsSent} câu hỏi sang Practice.`);
      },
      onError: (err) => {
        toast.error(adminFailure(err, "Đồng bộ dữ liệu thất bại.").message);
      },
    });
  };

  const handleActivateBank = () => {
    if (!bankVersion || activateBankMutation.isPending) return;
    if (
      !window.confirm(
        `Đặt phiên bản "${bankVersion}" làm ngân hàng chính duy nhất?\n\nCác phiên bản khác sẽ chuyển sang Lưu trữ và hệ thống học/thi (Practice) sẽ đồng bộ theo phiên bản này.`
      )
    ) {
      return;
    }
    activateBankMutation.mutate(bankVersion, {
      onSuccess: async (res) => {
        clearOfficialBankBrowserCache();
        setSelectedBankVersion(res.bankVersion);
        reset();
        await queryClient.invalidateQueries({ queryKey: ["admin", "bank-versions"] });
        await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank"] });
        await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank-page"] });
        window.setTimeout(() => {
          void queryClient.invalidateQueries({ queryKey: ["license", "catalog"] });
        }, 1200);
        toast.success(`Đã đặt "${res.bankVersion}" làm phiên bản ngân hàng chính.`);
      },
      onError: (err) => {
        toast.error(adminFailure(err, "Kích hoạt phiên bản ngân hàng thất bại.").message);
      },
    });
  };

  const handleDeleteBank = () => {
    if (!bankVersion || deleteBankMutation.isPending) return;
    if (
      !window.confirm(
        `Xóa phiên bản ngân hàng "${bankVersion}"?\n\nToàn bộ câu hỏi và chương thuộc phiên bản này sẽ bị xóa khỏi Content Builder và dọn đồng bộ khỏi Practice.`
      )
    ) {
      return;
    }
    const deletingVersion = bankVersion;
    const fallbackVersion =
      availableBankVersions.find((b) => b.bankVersion === "dts-2026-600-v1")?.bankVersion ??
      availableBankVersions.find((b) => b.bankVersion !== deletingVersion)?.bankVersion ??
      null;

    deleteBankMutation.mutate(deletingVersion, {
      onSuccess: async () => {
        clearOfficialBankBrowserCache();
        setSelectedBankVersion(fallbackVersion);
        reset();
        await queryClient.invalidateQueries({ queryKey: ["admin", "bank-versions"] });
        await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank"] });
        await queryClient.invalidateQueries({ queryKey: ["admin", "official-bank-page"] });
        window.setTimeout(() => {
          void queryClient.invalidateQueries({ queryKey: ["license", "catalog"] });
        }, 1200);
        toast.success(`Đã xóa phiên bản "${deletingVersion}".`);
      },
      onError: (err) => {
        toast.error(adminFailure(err, "Xóa phiên bản ngân hàng thất bại.").message);
      },
    });
  };

  const selectedChapterObj = bank.data?.chapters.find((c) => c.id === chapterId);
  const selectedChapterCount = chapterId ? (chapterCounts.get(chapterId) ?? 0) : (bank.data?.questions.length ?? 0);

  return (
    <div className="space-y-4">
      <section className={questionsView ? styles.bankToolbar : refined ? styles.browserCard : "space-y-4 rounded-2xl border bg-card p-4 shadow-sm"}>
        {!compact && (
          <div className={refined ? styles.browserHeader : "flex flex-wrap items-start justify-between gap-3"}>
            {!questionsView && <div>
              <h3 className={refined ? "flex items-center gap-2.5 text-[18px] font-bold text-[#0f172a]" : "flex items-center gap-2 text-base font-bold text-[#0f172a]"}>
                <span className="inline-block h-4 w-1 rounded-full bg-[#0758d9]" aria-hidden="true" />
                {view === "chapters" ? "Chương ngân hàng chuẩn" : "Ngân hàng câu hỏi chuẩn"}
              </h3>
              <p className={refined ? styles.browserDescription : "mt-1 text-sm text-muted-foreground"}>
                {view === "chapters"
                  ? "Xem chương và câu hỏi theo từng hạng GPLX."
                  : "Sửa từng câu theo phiên bản riêng hoặc nhập hàng loạt từ JSON / CSV để đồng bộ dữ liệu sang Practice."}
              </p>
            </div>}
            <div className="flex flex-wrap items-center gap-2">
              {canCreate && (
                <>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setGuideOpen(true)}
                    className="gap-1.5"
                    title="Xem hướng dẫn định dạng file JSON/CSV và tải file mẫu"
                  >
                    <HelpCircle className="size-4" />
                    Hướng dẫn nhập
                  </Button>
                  <Button type="button" size="sm" variant={questionsView ? "default" : "outline"} onClick={() => setCsvOpen(true)} className="gap-1.5">
                    <FileSpreadsheet className="size-4" />
                    Nhập JSON / CSV
                  </Button>
                </>
              )}
              {canUpdate && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleBackfill}
                  disabled={backfillMutation.isPending}
                  className="gap-1.5"
                >
                  {backfillMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />}
                  Đồng bộ dữ liệu
                </Button>
              )}
              {canActivateCurrentBank && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleActivateBank}
                  disabled={activateBankMutation.isPending || deleteBankMutation.isPending}
                  className="gap-1.5"
                  title="Đặt phiên bản đang xem làm ngân hàng chính cho toàn bộ hệ thống"
                >
                  {activateBankMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4 text-emerald-600" />}
                  Đặt làm bản chính
                </Button>
              )}
              {canDeleteCurrentBank && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleDeleteBank}
                  disabled={deleteBankMutation.isPending || activateBankMutation.isPending}
                  className="gap-1.5 border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                  title="Xóa phiên bản ngân hàng thử nghiệm này"
                >
                  {deleteBankMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
                  Xóa phiên bản
                </Button>
              )}
            </div>
          </div>
        )}

        <div className={questionsView ? styles.bankFilters : refined ? styles.filtersGrid : "grid items-end gap-3 md:grid-cols-3"}>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Hạng GPLX
            <select
              aria-label="Hạng GPLX của ngân hàng"
              className={refined ? styles.select : "h-10 rounded-lg border bg-background px-3 text-sm"}
              value={license}
              disabled={!catalog.isSuccess}
              onChange={(e) => {
                setSelectedLicense(e.target.value);
                reset();
              }}
            >
              <option value="">Chọn hạng GPLX</option>
              {catalog.data?.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.code} — {item.title}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-medium">
            <span className="flex flex-wrap items-center gap-x-2">{questionsView ? "Phiên bản ngân hàng" : "Phiên bản áp dụng"}
              {questionsView && isArchivedBank && <Badge variant="secondary">Chỉ xem</Badge>}
            </span>
            <select
              aria-label="Phiên bản ngân hàng chuẩn"
              className={refined ? styles.select : "h-10 rounded-lg border bg-background px-3 text-sm"}
              value={bankVersion}
              title={bankVersion}
              disabled={availableBankVersions.length === 0 || Boolean(selectionBankVersion)}
              onChange={(e) => {
                setSelectedBankVersion(e.target.value);
                reset();
              }}
            >
              {availableBankVersions.map((ver) => (
                <option key={ver.bankVersion} value={ver.bankVersion}>
                  {ver.bankVersion}
                  {ver.status === "ARCHIVED" ? " (Lưu trữ)" : " (Hiện hành)"}
                </option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-medium">
            {questionsView ? "Tìm trong trang này" : "Tìm trong trang đang xem"}
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className={refined ? styles.browserInput : "h-10 pl-9"}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setExpandedQuestionId(null);
                }}
                placeholder="Nội dung hoặc mã câu hỏi"
              />
            </div>
          </label>
        </div>

        <div className={questionsView ? styles.bankFilterOptions : refined ? styles.checkboxRow : "flex flex-wrap gap-5 text-sm"}>
          {questionsView && (
            <label className={styles.chapterFilter}>
              Chương
              <select
                className={styles.select}
                value={chapterId}
                disabled={!bank.data}
                onChange={(event) => {
                  setChapter(event.target.value);
                  setPage(0);
                  setSearch("");
                  setExpandedQuestionId(null);
                }}
              >
                <option value="">Tất cả chương</option>
                {bank.data?.chapters.map((chapter) => (
                  <option key={chapter.id} value={chapter.id}>
                    {chapter.title} ({chapterCounts.get(chapter.id) ?? 0})
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={critical}
              onChange={(e) => {
                setCritical(e.target.checked);
                setExpandedQuestionId(null);
                setPage(0);
                setSearch("");
              }}
            />
            {questionsView ? "Điểm liệt" : "Chỉ câu điểm liệt theo hạng"}
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={hasMedia}
              onChange={(e) => {
                setHasMedia(e.target.checked);
                setExpandedQuestionId(null);
                setPage(0);
                setSearch("");
              }}
            />
            {questionsView ? "Có ảnh" : "Chỉ câu có ảnh minh họa"}
          </label>
        </div>

        {isArchivedBank && !questionsView && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-sm text-amber-900">
            <Info className="size-4 shrink-0 text-amber-600" />
            <span>
              Bạn đang xem phiên bản ngân hàng <strong>{bankVersion}</strong> ở chế độ Lưu trữ (chỉ xem). Chọn phiên bản{" "}
              <em>Đang áp dụng</em> để chỉnh sửa hoặc tạo phiên bản mới.
            </span>
          </div>
        )}

        {catalog.isError && (
          <AdminPageState
            state="error"
            title="Không tải được danh mục hạng GPLX"
            error={catalog.error}
            onRetry={() => void catalog.refetch()}
          />
        )}
        {selected && !selected.bankCountsMatch && !isArchivedBank && (
          <p role="alert" className="text-sm text-amber-800">
            Số lượng câu hỏi của hạng này ở ngân hàng hiện hành ({selected.bankVersion}) chưa khớp hoàn toàn với ma trận chuẩn. Nếu bạn vừa nhập bản test ít câu, hãy bấm <strong>Xóa phiên bản</strong> test hoặc chọn <strong>dts-2026-600-v1</strong> rồi bấm <strong>Đặt làm bản chính</strong>.
          </p>
        )}
        {bank.data && !questionsView && (
          <div className={refined ? styles.browserStats : "flex flex-wrap gap-3 rounded-xl bg-muted/40 p-3 text-sm"}>
            <span>
              <strong>{bank.data.questions.length}</strong> câu thuộc hạng {bank.data.licenseClass}
            </span>
            <span>{bank.data.chapters.length} chương</span>
            <span>{bank.data.questions.filter((q) => q.isCritical).length} câu điểm liệt</span>
            <span>{eligible.length} câu theo bộ lọc</span>
          </div>
        )}
      </section>

      {bank.isError ? (
        <AdminPageState state="error" error={bank.error} onRetry={() => void bank.refetch()} />
      ) : bank.isLoading ? (
        <AdminPageState state="loading" title="Đang đọc ngân hàng chuẩn" />
      ) : (
        bank.data && (
          <div className={questionsView ? "min-w-0" : refined ? styles.browserBody : compact ? "grid gap-4 md:grid-cols-[220px_minmax(0,1fr)]" : "grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]"}>
            {!questionsView && <aside className={refined ? styles.chapterAside : "h-fit space-y-1.5 rounded-2xl border bg-card p-3"}>
              <h4 className={refined ? styles.chapterTitle : "p-2 text-sm font-semibold"}>
                {view === "chapters" ? "Chương chuẩn" : "Lọc theo chương"}
              </h4>
              <Button
                type="button"
                variant="ghost"
                className={!chapterId ? "w-full justify-between rounded-xl border border-[#dce5ff] bg-[#eef3ff] text-left font-semibold text-[#0758d9] hover:bg-[#e4edff]" : "w-full justify-between rounded-xl text-left text-[#334155] hover:bg-[#f8f9fc]"}
                onClick={() => {
                  setChapter("");
                  setPage(0);
                  setSearch("");
                }}
              >
                <span className="truncate">Tất cả chương</span>
                <span className={!chapterId ? "ml-2 rounded-md bg-white px-1.5 py-0.5 text-xs font-semibold text-[#0758d9]" : "ml-2 rounded-md bg-[#f1f5f9] px-1.5 py-0.5 text-xs text-[#475569]"}>{bank.data.questions.length}</span>
              </Button>
              {bank.data.chapters.map((c) => {
                const count = chapterCounts.get(c.id) ?? 0;
                const active = chapterId === c.id;
                return (
                  <Button
                    key={c.id}
                    type="button"
                    variant="ghost"
                    className={active ? "h-auto w-full justify-between rounded-xl border border-[#dce5ff] bg-[#eef3ff] py-2 text-left font-semibold text-[#0758d9] hover:bg-[#e4edff]" : "h-auto w-full justify-between rounded-xl py-2 text-left text-[#334155] hover:bg-[#f8f9fc]"}
                    onClick={() => {
                      setChapter(c.id);
                      setPage(0);
                      setSearch("");
                    }}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <BookOpen className="size-4 shrink-0" />
                      <span className="truncate">{c.title}</span>
                    </span>
                    <span className={active ? "ml-2 shrink-0 rounded-md bg-white px-1.5 py-0.5 text-xs font-semibold text-[#0758d9]" : "ml-2 shrink-0 rounded-md bg-[#f1f5f9] px-1.5 py-0.5 text-xs text-[#475569]"}>
                      {count}
                    </span>
                  </Button>
                );
              })}
            </aside>}

            <section aria-label="Danh sách câu hỏi chuẩn" className={questionsView ? styles.bankList : refined ? styles.questionPanel : "min-w-0 space-y-3 rounded-2xl border bg-card p-4 shadow-sm"}>
              {questionsView && (
                <div className={styles.bankResults} aria-live="polite">
                  <span><strong>{eligible.length}</strong> / {bank.data.questions.length} câu theo bộ lọc</span>
                  {search.trim() && details.isSuccess && !bank.isFetching && (
                    <span><strong>{questions.length}</strong> câu khớp trên trang này</span>
                  )}
                </div>
              )}
              {details.isError ? (
                <AdminPageState
                  state="error"
                  title={refined ? "Không tải được câu hỏi" : "Thông tin câu hỏi chưa đồng nhất"}
                  error={details.error}
                  onRetry={() => {
                    void bank.refetch().then((res) => (res.isSuccess ? details.refetch() : undefined));
                  }}
                />
              ) : metadata.length > 0 && (bank.isFetching || details.isPending) ? (
                <AdminPageState state="loading" title="Đang tải trang câu hỏi" />
              ) : questions.length === 0 ? (
                selectedChapterCount === 0 && selectedChapterObj && !critical && !hasMedia ? (
                  <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 p-8 text-center">
                    <Info className="size-8 text-primary" />
                    <div className="space-y-1">
                      <p className="font-semibold text-foreground">
                        Hạng {bank.data.licenseClass} không có câu hỏi thuộc {selectedChapterObj.title}
                      </p>
                      <p className="max-w-md text-sm text-muted-foreground">
                        Chọn chương khác hoặc xem tất cả câu hỏi của hạng {bank.data.licenseClass}.
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setChapter("");
                        setPage(0);
                      }}
                    >
                      Xem tất cả {bank.data.questions.length} câu hạng {bank.data.licenseClass}
                    </Button>
                  </div>
                ) : (
                  <AdminPageState state="empty" title={search ? "Không có kết quả trong trang này" : "Chưa có câu theo bộ lọc"} />
                )
              ) : (
                questions.map((q) => (
                  <article key={q.id} className={questionsView ? styles.bankQuestion : refined ? styles.questionArticle : "space-y-3 rounded-xl border p-3.5"}>
                    {questionsView ? (
                      <div className={styles.bankQuestionRow}>
                        <div className="min-w-0">
                          <div className="mb-1 flex flex-wrap items-center gap-2">
                            <Badge variant="secondary" className={q.status === "PUBLISHED" ? styles.publishedBadge : undefined}>{adminStatusLabel(q.status)}</Badge>
                            {q.questionVersion && <Badge variant="outline">V{q.questionVersion}</Badge>}
                            {q.isCritical && <Badge variant="outline" className={styles.criticalBadge}>Điểm liệt</Badge>}
                          </div>
                          <p className="line-clamp-2 font-medium leading-snug">{q.content}</p>
                        </div>
                        <div className={styles.bankQuestionActions}>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            aria-expanded={expandedQuestionId === q.id}
                            aria-controls={`bank-question-${q.id}`}
                            onClick={() => setExpandedQuestionId(expandedQuestionId === q.id ? null : q.id)}
                          >
                            {expandedQuestionId === q.id ? "Thu gọn" : "Xem chi tiết"}
                            <ChevronDown className={expandedQuestionId === q.id ? "rotate-180" : undefined} aria-hidden="true" />
                          </Button>
                          {canUpdate && (
                            <Button type="button" size="sm" variant="outline" onClick={() => openRevise(q)}>
                              <Pencil aria-hidden="true" />
                              Chỉnh sửa
                            </Button>
                          )}
                          <Button type="button" size="sm" variant="outline" onClick={() => void openHistory(q.id)}>
                            <History aria-hidden="true" />
                            Xem lịch sử
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className={refined ? styles.questionMeta : "flex flex-wrap items-center justify-between gap-2"}>
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant="outline"
                            className={
                              q.status === "PUBLISHED"
                                ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#065f46]"
                                : "border-[#dce2ee] bg-[#f8f9fc] text-[#475569]"
                            }
                          >
                            {adminStatusLabel(q.status)}
                          </Badge>
                          {q.questionVersion && (
                            <Badge variant="outline" className="border-[#dce5ff] bg-[#eef3ff] font-semibold text-[#0758d9]">
                              Phiên bản câu: V{q.questionVersion}
                            </Badge>
                          )}
                          {q.isCritical && (
                            <Badge variant="outline" className="border-[#fde68a] bg-[#fffbeb] font-semibold text-[#92400e]">
                              Điểm liệt
                            </Badge>
                          )}
                        </div>
                        <div className="ml-auto flex flex-wrap items-center gap-2">
                          {!onPick && !compact && (
                            <Button type="button" size="sm" variant="outline" onClick={() => void openHistory(q.id)} className="gap-1.5">
                              <History className="size-3.5" />
                              Lịch sử
                            </Button>
                          )}
                          {canUpdate && (
                            <Button type="button" size="sm" variant="outline" onClick={() => openRevise(q)} className="gap-1.5">
                              <Pencil className="size-3.5" />
                              Sửa (Tạo phiên bản mới)
                            </Button>
                          )}
                          {onPick && (
                            <Button
                              type="button"
                              size="sm"
                              disabled={isPicking || excluded.has(q.id) || (Boolean(selectionBankVersion) && selectionBankVersion !== bankVersion)}
                              onClick={() => {
                                if (!excluded.has(q.id)) onPick(q);
                              }}
                            >
                              {excluded.has(q.id) ? "Đã chọn" : "Chọn câu này"}
                            </Button>
                          )}
                        </div>
                      </div>
                    )}
                    <div id={questionsView ? `bank-question-${q.id}` : undefined} hidden={questionsView && expandedQuestionId !== q.id} className={questionsView ? styles.bankQuestionDetail : "space-y-3"}>
                      {(!questionsView || expandedQuestionId === q.id) && <>
                        <p className={refined ? styles.questionContent : "text-sm font-medium leading-relaxed"}>{q.content}</p>
                        {q.mediaFileIds.map((id) => (
                          <MediaImage key={id} src={id} alt="Minh họa câu hỏi" className="mx-auto max-h-56 max-w-full rounded-lg border object-contain" />
                        ))}
                        <div className={refined ? styles.optionsGrid : "grid gap-2"}>
                          {q.options.map((o, i) => (
                            <p
                              key={o.id}
                              className={
                                refined
                                  ? `${styles.optionItem} ${o.isCorrect ? styles.optionCorrect : ""}`
                                  : `rounded-lg border px-3 py-2 text-sm ${
                                      o.isCorrect ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "bg-muted/20"
                                    }`
                              }
                            >
                              <strong>{String.fromCharCode(65 + i)}. </strong>
                              {o.text}
                              {o.isCorrect && <span className="ml-2 font-semibold">✓ Đáp án đúng</span>}
                            </p>
                          ))}
                        </div>
                        {q.explanation && (
                          <p className="rounded-lg bg-primary/5 p-3 text-sm">
                            <strong>Giải thích: </strong>
                            {q.explanation}
                          </p>
                        )}
                      </>}
                    </div>
                  </article>
                ))
              )}

              {totalPages > 0 && (
                <div className={questionsView ? styles.bankPager : "flex items-center justify-end gap-3"}>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={currentPage === 0 || details.isFetching}
                    onClick={() => {
                      setPage(currentPage - 1);
                      setExpandedQuestionId(null);
                      setSearch("");
                    }}
                    aria-label="Trang câu hỏi trước"
                  >
                    <ChevronLeft className="size-4" />
                  </Button>
                  <span className="text-sm">
                    Trang {currentPage + 1} / {totalPages}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={currentPage + 1 >= totalPages || details.isFetching}
                    onClick={() => {
                      setPage(currentPage + 1);
                      setExpandedQuestionId(null);
                      setSearch("");
                    }}
                    aria-label="Trang câu hỏi tiếp theo"
                  >
                    <ChevronRight className="size-4" />
                  </Button>
                </div>
              )}
            </section>
          </div>
        )
      )}

      <QuestionImportGuideDialog
        mode="OFFICIAL"
        open={guideOpen}
        onOpenChange={setGuideOpen}
        onOpenImport={() => setCsvOpen(true)}
      />

      <CsvQuestionImportDialog
        mode="OFFICIAL"
        open={csvOpen}
        onOpenChange={setCsvOpen}
        onOpenGuide={() => setGuideOpen(true)}
        suggestedBankVersion={suggestNextVersion(availableBankVersions)}
        onImported={(res) => {
          clearOfficialBankBrowserCache();
          void queryClient.invalidateQueries({ queryKey: ["admin", "official-bank"] });
          void queryClient.invalidateQueries({ queryKey: ["admin", "official-bank-page"] });
          if (res.bankVersion) {
            setSelectedBankVersion(res.bankVersion);
          }
          reset();
        }}
      />

      <Dialog open={Boolean(revising)} onOpenChange={(open) => !open && setRevising(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Sửa câu hỏi &amp; Tạo phiên bản mới</DialogTitle>
            <DialogDescription>
              Phiên bản hiện tại sẽ tự chuyển sang Lưu trữ (ARCHIVED) và tạo phiên bản mới cho riêng câu hỏi này (không nhân bản cả ngân hàng).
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
                    onChange={(e) =>
                      setEditOptions((prev) => prev.map((item, i) => (i === idx ? { ...item, content: e.target.value } : item)))
                    }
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
              <span>Xuất bản ngay phiên bản mới và đồng bộ dữ liệu sang Practice (nếu bỏ chọn sẽ lưu Bản nháp để sửa ảnh/chi tiết thêm)</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setRevising(null)}>
                Hủy
              </Button>
              <Button type="button" onClick={handleSubmitRevise} disabled={reviseMutation.isPending}>
                {reviseMutation.isPending && <Loader2 className="mr-2 size-4 animate-spin" />}
                {publishNow ? "Lưu & Xuất bản bản mới" : "Lưu trữ bản cũ & Tạo bản nháp mới"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(historyQuestionId)} onOpenChange={(open) => !open && setHistoryQuestionId(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Lịch sử phiên bản câu hỏi</DialogTitle>
            <DialogDescription>Theo dõi các phiên bản đã lưu trữ và phiên bản đang xuất bản.</DialogDescription>
          </DialogHeader>
          {historyLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="size-6 animate-spin text-primary" />
            </div>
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
    </div>
  );
}
