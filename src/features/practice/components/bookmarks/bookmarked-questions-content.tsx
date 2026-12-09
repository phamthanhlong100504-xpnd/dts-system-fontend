"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  RefreshCcw,
  Search,
  Sparkles,
} from "lucide-react";

import { MediaImage } from "@/components/ui/media-image";
import { CHAPTER_META } from "@/features/practice/practice-service";
import type { HydratedBookmarkedQuestion } from "@/features/practice/bookmarked-questions-types";
import {
  useBookmarkedQuestions,
  useToggleBookmarkedQuestion,
} from "@/features/practice/use-bookmarked-questions";
import { useRAGStore } from "@/features/rag-chat/rag-store";
import { cn } from "@/lib/utils";

interface BookmarkedQuestionsContentProps {
  licenseClass: string;
  onStartReview: (questionId?: number) => void;
}

const OPTION_LABELS = ["A", "B", "C", "D"];

export function BookmarkedQuestionsContent({
  licenseClass,
  onStartReview,
}: BookmarkedQuestionsContentProps) {
  const [selectedChapter, setSelectedChapter] = useState<number | "ALL">("ALL");
  const [criticalOnly, setCriticalOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [revealedIds, setRevealedIds] = useState<Record<number, boolean>>({});

  const questionsQuery = useBookmarkedQuestions(licenseClass);
  const toggleBookmark = useToggleBookmarkedQuestion(licenseClass);

  const allQuestions = useMemo(
    () => questionsQuery.data ?? [],
    [questionsQuery.data]
  );

  const chapterCounts = useMemo(() => {
    const counts = new Map<number, number>();
    for (const q of allQuestions) {
      counts.set(q.chapterId, (counts.get(q.chapterId) ?? 0) + 1);
    }
    return Array.from(counts.entries()).sort((a, b) => a[0] - b[0]);
  }, [allQuestions]);

  const filteredQuestions = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();
    return allQuestions.filter((item) => {
      if (selectedChapter !== "ALL" && item.chapterId !== selectedChapter) {
        return false;
      }
      if (criticalOnly && !item.isCritical) {
        return false;
      }
      if (keyword && !item.questionText.toLowerCase().includes(keyword)) {
        return false;
      }
      return true;
    });
  }, [allQuestions, selectedChapter, criticalOnly, searchQuery]);

  function toggleReveal(questionId: number) {
    setRevealedIds((prev) => ({
      ...prev,
      [questionId]: !prev[questionId],
    }));
  }

  return (
    <div className="font-dts w-full pb-16 pt-7 text-[#101828]">
      <div className="px-5 lg:px-[1cm]">
        <Link
          href="/practice"
          className="inline-flex items-center gap-2 rounded-[8px] py-2 text-[13.5px] font-medium text-[#475467] transition hover:text-[#0758d9]"
        >
          <ArrowLeft className="size-4" strokeWidth={2} />
          Quay lại Ôn luyện
        </Link>
      </div>

      <div className="mx-auto mt-5 w-full max-w-[1060px] px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-[26px] font-bold tracking-[-0.025em] text-[#101828]">
                Câu hỏi đã đánh dấu
              </h1>
              <span className="rounded-[8px] bg-[#eaf1ff] px-2.5 py-1 text-[12.5px] font-semibold text-[#0758d9]">
                Hạng {licenseClass}
              </span>
            </div>
            <p className="mt-2 text-[14.5px] font-medium leading-6 text-[#475467]">
              Tổng hợp các câu hỏi lý thuyết bạn đã lưu để xem lại, kiểm tra đáp án và ôn tập nhanh.
            </p>
          </div>

          {allQuestions.length > 0 && (
            <button
              type="button"
              onClick={() => onStartReview()}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[10px] bg-[#0758d9] px-5 text-[13.5px] font-semibold text-white shadow-[0_2px_6px_rgba(7,88,217,0.18)] transition hover:bg-[#064fc3]"
            >
              Ôn tập tương tác ({allQuestions.length} câu)
              <ArrowRight className="size-4" strokeWidth={2.2} />
            </button>
          )}
        </div>

        {questionsQuery.isLoading && (
          <div className="mt-8 space-y-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-44 animate-pulse rounded-[16px] border border-[#e3e5ec] bg-white p-6"
              />
            ))}
          </div>
        )}

        {questionsQuery.isError && (
          <div className="mt-8 rounded-[18px] border border-[#fecdca] bg-white px-6 py-10 text-center">
            <h2 className="text-[17px] font-bold text-[#101828]">
              Không tải được danh sách câu đã đánh dấu
            </h2>
            <p className="mt-2 text-[14.5px] font-medium text-[#475467]">
              Vui lòng kiểm tra kết nối và thử tải lại.
            </p>
            <button
              type="button"
              onClick={() => void questionsQuery.refetch()}
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#eef2ff] px-5 text-[13.5px] font-semibold text-[#0758d9] transition hover:bg-[#dfe7ff]"
            >
              <RefreshCcw className="size-4" />
              Thử lại
            </button>
          </div>
        )}

        {!questionsQuery.isLoading &&
          !questionsQuery.isError &&
          allQuestions.length === 0 && (
            <section className="mt-8 rounded-[18px] border border-[#dedfea] bg-white px-8 py-12 text-center shadow-[0_4px_14px_rgba(31,41,55,0.055)]">
              <div className="mx-auto flex size-12 items-center justify-center rounded-[12px] bg-[#eef3ff] text-[#0758d9]">
                <Bookmark className="size-5" strokeWidth={2} />
              </div>
              <h2 className="mt-5 text-[20px] font-bold text-[#101828]">
                Bạn chưa đánh dấu câu hỏi nào
              </h2>
              <p className="mx-auto mt-2.5 max-w-[520px] text-[14.5px] font-medium leading-6 text-[#475467]">
                Khi học theo chương, ôn câu điểm liệt hoặc ôn câu làm sai, bạn có thể nhấn
                &ldquo;Đánh dấu câu này&rdquo; để lưu lại xem lại tại đây.
              </p>
              <div className="mt-6 flex justify-center">
                <Link
                  href="/practice/chapters"
                  className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-[#0758d9] px-6 text-[13.5px] font-semibold text-white transition hover:bg-[#064fc3]"
                >
                  Học theo chương ngay
                  <ArrowRight className="size-4" />
                </Link>
              </div>
            </section>
          )}

        {!questionsQuery.isLoading &&
          !questionsQuery.isError &&
          allQuestions.length > 0 && (
            <>
              <div className="mt-7 rounded-[16px] border border-[#e3e5ec] bg-white p-4 shadow-[0_2px_8px_rgba(15,23,42,0.03)]">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedChapter("ALL")}
                    className={cn(
                      "rounded-[9px] px-3.5 py-2 text-[13px] font-semibold transition",
                      selectedChapter === "ALL"
                        ? "bg-[#0758d9] text-white"
                        : "bg-[#f3f5fb] text-[#344054] hover:bg-[#e9edf7]"
                    )}
                  >
                    Tất cả ({allQuestions.length})
                  </button>

                  {chapterCounts.map(([chapterId, count]) => (
                    <button
                      key={chapterId}
                      type="button"
                      onClick={() => setSelectedChapter(chapterId)}
                      className={cn(
                        "rounded-[9px] px-3.5 py-2 text-[13px] font-semibold transition",
                        selectedChapter === chapterId
                          ? "bg-[#0758d9] text-white"
                          : "bg-[#f3f5fb] text-[#344054] hover:bg-[#e9edf7]"
                      )}
                    >
                      Chương {chapterId} ({count})
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => setCriticalOnly((v) => !v)}
                    className={cn(
                      "ml-auto inline-flex items-center gap-1.5 rounded-[9px] border px-3.5 py-2 text-[13px] font-semibold transition",
                      criticalOnly
                        ? "border-[#f97316] bg-[#fff7ed] text-[#c2410c]"
                        : "border-[#dde2ec] bg-white text-[#475467] hover:bg-[#f8f9fc]"
                    )}
                  >
                    <AlertTriangle className="size-3.5" />
                    Chỉ câu điểm liệt
                  </button>
                </div>

                <div className="relative mt-3">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[#98a2b3]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm nhanh theo nội dung câu hỏi..."
                    className="h-10 w-full rounded-[10px] border border-[#dce1ea] bg-[#fafbfe] pl-10 pr-4 text-[13.5px] font-medium text-[#101828] outline-none transition focus:border-[#0758d9] focus:bg-white"
                  />
                </div>
              </div>

              {filteredQuestions.length === 0 ? (
                <div className="mt-6 rounded-[16px] border border-dashed border-[#d5dbe7] bg-white px-6 py-10 text-center">
                  <p className="text-[15.5px] font-semibold text-[#101828]">
                    Không tìm thấy câu hỏi phù hợp với bộ lọc hiện tại
                  </p>
                </div>
              ) : (
                <div className="mt-6 space-y-5">
                  {filteredQuestions.map((item, idx) => (
                    <BookmarkedQuestionCard
                      key={item.questionId}
                      item={item}
                      index={idx + 1}
                      revealed={Boolean(revealedIds[item.questionId])}
                      isToggling={
                        toggleBookmark.isPending &&
                        toggleBookmark.variables?.questionId === item.questionId
                      }
                      onToggleReveal={() => toggleReveal(item.questionId)}
                      onUnbookmark={() =>
                        toggleBookmark.mutate({
                          chapterId: item.chapterId,
                          questionId: item.questionId,
                          bookmarked: false,
                        })
                      }
                      onAskAI={() =>
                        useRAGStore
                          .getState()
                          .openWithQuestion(item.questionId, item.questionText, {
                            selectedAnswer: item.selectedAnswer ?? undefined,
                            isCorrect: item.isCorrect ?? undefined,
                          })
                      }
                    />
                  ))}
                </div>
              )}
            </>
          )}
      </div>
    </div>
  );
}

function BookmarkedQuestionCard({
  item,
  index,
  revealed,
  isToggling,
  onToggleReveal,
  onUnbookmark,
  onAskAI,
}: {
  item: HydratedBookmarkedQuestion;
  index: number;
  revealed: boolean;
  isToggling: boolean;
  onToggleReveal: () => void;
  onUnbookmark: () => void;
  onAskAI: () => void;
}) {
  const correctAnswer = item.correctAnswer?.trim().toUpperCase() ?? "";
  const chapterMeta = CHAPTER_META[String(item.chapterId)];

  return (
    <article className="rounded-[16px] border border-[#dedfea] bg-white p-6 shadow-[0_3px_12px_rgba(31,41,55,0.04)]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-[7px] bg-[#eef2ff] px-2.5 py-1 text-[12.5px] font-bold text-[#0758d9]">
            Câu {index}
          </span>
          <span className="rounded-[7px] bg-[#f3f5fb] px-2.5 py-1 text-[12.5px] font-semibold text-[#344054]">
            Chương {item.chapterId}
            {chapterMeta ? `: ${chapterMeta.name}` : ""}
          </span>
          {item.isCritical && (
            <span className="inline-flex items-center gap-1 rounded-[7px] bg-[#fff4e5] px-2.5 py-1 text-[12px] font-bold text-[#c2410c]">
              <AlertTriangle className="size-3" />
              Điểm liệt
            </span>
          )}
        </div>

        <button
          type="button"
          disabled={isToggling}
          onClick={onUnbookmark}
          className="inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-[#7fa5eb] bg-[#eaf1ff] px-3 text-[12.5px] font-semibold text-[#0758d9] transition hover:bg-[#dce8ff] disabled:opacity-60"
        >
          <Bookmark className="size-3.5 fill-current" />
          Bỏ đánh dấu
        </button>
      </div>

      <h2 className="mt-4 text-[16px] font-bold leading-[1.6] text-[#101828]">
        {item.questionText}
      </h2>

      {(item.mediaFileId || item.imageUrl) && (
        <div className="mt-4 flex justify-center">
          <MediaImage
            src={item.mediaFileId ?? item.imageUrl ?? undefined}
            alt={`Hình minh họa câu ${item.questionId}`}
            className="max-h-[260px] max-w-full rounded-[10px] border border-[#e5e8ee] object-contain"
          />
        </div>
      )}

      <div className="mt-4 space-y-2.5">
        {item.options.map((opt, optIdx) => {
          const label = (
            opt.label?.trim() ||
            OPTION_LABELS[optIdx] ||
            String.fromCharCode(65 + optIdx)
          ).toUpperCase();
          const isCorrectOption = revealed && label === correctAnswer;

          return (
            <div
              key={label}
              className={cn(
                "flex items-center gap-3 rounded-[10px] border px-3.5 py-2.5 text-[14px] font-medium",
                isCorrectOption
                  ? "border-[#18a566] bg-[#effaf4] text-[#05603a]"
                  : "border-[#e5e8f0] bg-[#f8f9fc] text-[#344054]"
              )}
            >
              <span
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-[6px] border text-[12.5px] font-bold",
                  isCorrectOption
                    ? "border-[#abefc6] bg-[#ecfdf3] text-[#067647]"
                    : "border-[#dde2ea] bg-white text-[#344054]"
                )}
              >
                {label}
              </span>
              <span className="flex-1">{opt.text?.trim() ?? ""}</span>
              {isCorrectOption && (
                <CheckCircle2 className="size-4 shrink-0 text-[#18a566]" />
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#eef0f5] pt-4">
        <button
          type="button"
          onClick={onToggleReveal}
          className="inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-[#d9dfeb] bg-white px-3.5 text-[12.5px] font-semibold text-[#344054] transition hover:bg-[#f4f6fb]"
        >
          {revealed ? (
            <>
              <EyeOff className="size-3.5" />
              Ẩn đáp án & giải thích
            </>
          ) : (
            <>
              <Eye className="size-3.5" />
              Xem đáp án & giải thích
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onAskAI}
          className="inline-flex h-9 items-center gap-1.5 rounded-[9px] bg-linear-to-r from-blue-600 to-indigo-600 px-3.5 text-[12.5px] font-semibold text-white shadow-xs transition hover:opacity-90"
        >
          <Sparkles className="size-3.5 text-yellow-300" />
          Hỏi Giảng viên AI
        </button>
      </div>

      {revealed && (
        <div className="mt-4 rounded-[12px] border border-[#dfe4ff] bg-[#f4f5ff] px-4 py-3.5">
          <div className="flex items-center gap-2 text-[13.5px] font-bold text-[#0758d9]">
            <Info className="size-4" />
            <span>
              Đáp án đúng: {correctAnswer || "Đang cập nhật"}
            </span>
          </div>
          {item.explanation?.trim() && (
            <p className="mt-2 whitespace-pre-line text-[14px] font-medium leading-[1.65] text-[#344054]">
              {item.explanation}
            </p>
          )}
        </div>
      )}
    </article>
  );
}
