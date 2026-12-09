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
  Info,
  Sparkles,
  XCircle,
} from "lucide-react";

import { MediaImage } from "@/components/ui/media-image";
import {
  useBookmarkedQuestions,
  useToggleBookmarkedQuestion,
} from "@/features/practice/use-bookmarked-questions";
import { useRAGStore } from "@/features/rag-chat/rag-store";
import { cn } from "@/lib/utils";

const OPTION_LABELS = ["A", "B", "C", "D"];

export function BookmarkedReviewSessionContent({
  licenseClass,
}: {
  licenseClass: string;
}) {
  const normalizedLicense = licenseClass.trim().toUpperCase();
  const [position, setPosition] = useState(1);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});

  const questionsQuery = useBookmarkedQuestions(normalizedLicense);
  const toggleBookmark = useToggleBookmarkedQuestion(normalizedLicense);

  const questions = useMemo(
    () => questionsQuery.data ?? [],
    [questionsQuery.data]
  );

  const totalQuestions = questions.length;
  const currentPosition =
    totalQuestions > 0 ? Math.min(totalQuestions, Math.max(1, position)) : 1;
  const current = questions[currentPosition - 1];

  if (questionsQuery.isLoading) {
    return (
      <div className="font-dts flex min-h-[calc(100vh-64px)] items-center justify-center bg-[#f7f6fb]">
        <p className="text-[14.5px] font-medium text-[#475467]">
          Đang tải câu hỏi đã đánh dấu...
        </p>
      </div>
    );
  }

  if (questionsQuery.isError) {
    return (
      <div className="font-dts flex min-h-[calc(100vh-64px)] items-center justify-center bg-[#f7f6fb] px-6">
        <div className="text-center">
          <p className="text-[16px] font-bold text-[#101828]">
            Không thể tải danh sách câu đã đánh dấu
          </p>
          <button
            type="button"
            onClick={() => void questionsQuery.refetch()}
            className="mt-4 h-10 rounded-[10px] bg-[#0758d9] px-5 text-[13.5px] font-semibold text-white"
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  if (!current) {
    return (
      <div className="font-dts flex min-h-[calc(100vh-64px)] items-center justify-center bg-[#f7f6fb] px-6">
        <div className="max-w-md rounded-[18px] border border-[#dedfea] bg-white p-8 text-center shadow-xs">
          <Bookmark className="mx-auto size-10 text-[#0758d9]" />
          <h1 className="mt-4 text-[19px] font-bold text-[#101828]">
            Chưa có câu hỏi đã đánh dấu
          </h1>
          <p className="mt-2 text-[14.5px] font-medium text-[#475467]">
            Hãy đánh dấu câu hỏi khi học theo chương, câu điểm liệt hoặc câu làm sai để ôn tập tại đây.
          </p>
          <Link
            href="/practice/bookmarks"
            className="mt-6 inline-flex h-10 items-center gap-2 rounded-[10px] bg-[#0758d9] px-5 text-[13.5px] font-semibold text-white"
          >
            Quay lại danh sách
          </Link>
        </div>
      </div>
    );
  }

  const selectedAnswer = answers[current.questionId];
  const correctAnswer = current.correctAnswer?.trim().toUpperCase() ?? "";
  const isAnswered = Boolean(selectedAnswer);
  const isRevealed = Boolean(revealed[current.questionId]) || isAnswered;
  const isCorrect =
    Boolean(selectedAnswer && correctAnswer) && selectedAnswer === correctAnswer;

  const answeredCount = questions.filter((q) => Boolean(answers[q.questionId])).length;

  function handleSelectAnswer(label: string) {
    if (isAnswered) return;
    setAnswers((prev) => ({ ...prev, [current.questionId]: label }));
  }

  function handleUnbookmarkCurrent() {
    toggleBookmark.mutate({
      chapterId: current.chapterId,
      questionId: current.questionId,
      bookmarked: false,
    });
  }

  return (
    <div className="font-dts min-h-[calc(100vh-64px)] bg-[#f7f6fb] pb-14 pt-6 text-[#101828]">
      <div className="mx-auto max-w-[1220px] px-5">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/practice/bookmarks"
            className="inline-flex items-center gap-2 rounded-[8px] py-1.5 text-[13.5px] font-semibold text-[#475467] hover:text-[#0758d9]"
          >
            <ArrowLeft className="size-4" />
            Quay lại danh sách đã đánh dấu
          </Link>

          <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[#344054]">
            <span>Hạng {normalizedLicense}</span>
            <span className="text-[#cbd5e1]">•</span>
            <span>
              Câu {currentPosition} / {totalQuestions}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_320px]">
          <section className="rounded-[18px] border border-[#dedfea] bg-white p-6 shadow-[0_4px_14px_rgba(31,41,55,0.055)] lg:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eef0f5] pb-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-[7px] bg-[#eaf1ff] px-2.5 py-1 text-[12.5px] font-bold text-[#0758d9]">
                  Chương {current.chapterId}
                </span>
                {current.isCritical && (
                  <span className="inline-flex items-center gap-1 rounded-[7px] bg-[#fff4e5] px-2.5 py-1 text-[12px] font-bold text-[#c2410c]">
                    <AlertTriangle className="size-3.5" />
                    Câu điểm liệt
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={toggleBookmark.isPending}
                onClick={handleUnbookmarkCurrent}
                className="inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-[#7fa5eb] bg-[#eaf1ff] px-3.5 text-[12.5px] font-semibold text-[#0758d9] transition hover:bg-[#dce8ff] disabled:opacity-60"
              >
                <Bookmark className="size-3.5 fill-current" />
                Bỏ đánh dấu
              </button>
            </div>

            <div className="py-6">
              <h2 className="text-[16.5px] font-bold leading-[1.6] text-[#101828]">
                {current.questionText}
              </h2>

              {(current.mediaFileId || current.imageUrl) && (
                <div className="mt-5 flex justify-center">
                  <MediaImage
                    src={current.mediaFileId ?? current.imageUrl ?? undefined}
                    alt={`Hình minh họa câu ${currentPosition}`}
                    className="max-h-[300px] max-w-full rounded-[10px] border border-[#e5e8ee] object-contain"
                  />
                </div>
              )}

              <div className="mt-6 space-y-3">
                {current.options.map((option, idx) => {
                  const label = (
                    option.label?.trim() ||
                    OPTION_LABELS[idx] ||
                    String.fromCharCode(65 + idx)
                  ).toUpperCase();
                  const isSelected = selectedAnswer === label;
                  const isCorrectOption = isRevealed && label === correctAnswer;
                  const isWrongSelected =
                    isAnswered && isSelected && label !== correctAnswer;

                  return (
                    <button
                      key={label}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => handleSelectAnswer(label)}
                      className={cn(
                        "flex min-h-[60px] w-full items-center gap-3.5 rounded-[12px] border px-4 py-3 text-left transition",
                        !isRevealed &&
                          "border-[#e3e3ee] bg-[#f5f4fb] hover:border-[#abc3ee] hover:bg-[#f1f4ff]",
                        isRevealed &&
                          isCorrectOption &&
                          "border-[#18a566] bg-[#effaf4]",
                        isRevealed &&
                          isWrongSelected &&
                          "border-[#e34848] bg-[#fff3f2]",
                        isRevealed &&
                          !isCorrectOption &&
                          !isWrongSelected &&
                          "border-[#e5e6ed] bg-[#f6f6f8] opacity-70"
                      )}
                    >
                      <span
                        className={cn(
                          "flex size-8 shrink-0 items-center justify-center rounded-[7px] border text-[13.5px] font-semibold",
                          !isRevealed &&
                            "border-[#dde2ea] bg-[#eef0f5] text-[#344054]",
                          isCorrectOption &&
                            "border-[#abefc6] bg-[#ecfdf3] text-[#067647]",
                          isWrongSelected &&
                            "border-[#fecdca] bg-[#fef3f2] text-[#b42318]",
                          isRevealed &&
                            !isCorrectOption &&
                            !isWrongSelected &&
                            "border-[#e4e7ec] bg-[#f2f4f7] text-[#98a2b3]"
                        )}
                      >
                        {label}
                      </span>
                      <span className="flex-1 text-[14.5px] font-medium leading-6 text-[#344054]">
                        {option.text?.trim() ?? ""}
                      </span>
                    </button>
                  );
                })}
              </div>

              {!isAnswered && (
                <div className="mt-4">
                  <button
                    type="button"
                    onClick={() =>
                      setRevealed((prev) => ({
                        ...prev,
                        [current.questionId]: !prev[current.questionId],
                      }))
                    }
                    className="inline-flex h-9 items-center gap-1.5 rounded-[9px] border border-[#d9dfeb] bg-white px-3.5 text-[12.5px] font-semibold text-[#344054] hover:bg-[#f4f6fb]"
                  >
                    <Eye className="size-3.5" />
                    {revealed[current.questionId] ? "Ẩn đáp án" : "Hiện đáp án"}
                  </button>
                </div>
              )}

              {isRevealed && (
                <div className="mt-5 rounded-[12px] border border-[#dfe4ff] bg-[#f4f5ff] px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {isAnswered ? (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[13px] font-semibold",
                          isCorrect
                            ? "bg-[#d1fadf] text-[#027a48]"
                            : "bg-[#fee4e2] text-[#b42318]"
                        )}
                      >
                        {isCorrect ? (
                          <CheckCircle2 className="size-3.5" />
                        ) : (
                          <XCircle className="size-3.5" />
                        )}
                        {isCorrect
                          ? "Chính xác"
                          : `Chưa chính xác (Đáp án đúng: ${correctAnswer})`}
                      </span>
                    ) : (
                      <span className="text-[13.5px] font-bold text-[#0758d9]">
                        Đáp án đúng: {correctAnswer}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        useRAGStore
                          .getState()
                          .openWithQuestion(current.questionId, current.questionText, {
                            selectedAnswer,
                            isCorrect,
                          })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-linear-to-r from-blue-600 to-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:opacity-90"
                    >
                      <Sparkles className="size-3.5 text-yellow-300" />
                      Hỏi Giảng viên AI về câu này
                    </button>
                  </div>

                  {current.explanation?.trim() && (
                    <div className="mt-3">
                      <h3 className="flex items-center gap-1.5 text-[14px] font-bold text-[#101828]">
                        <Info className="size-4 text-[#0758d9]" />
                        Giải thích chi tiết
                      </h3>
                      <p className="mt-1.5 whitespace-pre-line pl-5 text-[14px] font-medium leading-[1.65] text-[#344054]">
                        {current.explanation}
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[#eef0f4] pt-5">
              <button
                type="button"
                disabled={currentPosition <= 1}
                onClick={() => setPosition(currentPosition - 1)}
                className="inline-flex h-10 min-w-[118px] items-center justify-center gap-2 rounded-[9px] bg-[#f3f5fb] px-4 text-[13.5px] font-semibold text-[#344054] transition hover:bg-[#e9edf6] disabled:pointer-events-none disabled:opacity-40"
              >
                <ArrowLeft className="size-4" />
                Câu trước
              </button>

              <span className="text-[12.5px] font-medium text-[#475467]">
                Đã thử trả lời: {answeredCount}/{totalQuestions}
              </span>

              <button
                type="button"
                disabled={currentPosition >= totalQuestions}
                onClick={() => setPosition(currentPosition + 1)}
                className="inline-flex h-10 min-w-[118px] items-center justify-center gap-2 rounded-[9px] bg-[#0758d9] px-4 text-[13.5px] font-semibold text-white transition hover:bg-[#064fc3] disabled:pointer-events-none disabled:opacity-40"
              >
                Câu tiếp
                <ArrowRight className="size-4" />
              </button>
            </div>
          </section>

          <aside className="rounded-[16px] border border-[#dedfea] bg-white px-5 py-5 shadow-[0_4px_14px_rgba(31,41,55,0.055)]">
            <h2 className="text-[15.5px] font-bold text-[#101828]">
              Danh sách câu đã đánh dấu
            </h2>
            <p className="mt-1 text-[12.5px] font-medium text-[#475467]">
              Chọn nhanh vị trí câu cần ôn ({totalQuestions} câu)
            </p>
            <div className="mt-4 grid grid-cols-5 gap-2">
              {questions.map((q, idx) => {
                const pos = idx + 1;
                const ans = answers[q.questionId];
                const corr = q.correctAnswer?.trim().toUpperCase();
                const isActive = pos === currentPosition;
                const isRight = Boolean(ans && corr && ans === corr);
                const isWrong = Boolean(ans && corr && ans !== corr);

                return (
                  <button
                    key={q.questionId}
                    type="button"
                    onClick={() => setPosition(pos)}
                    className={cn(
                      "flex h-9 items-center justify-center rounded-[8px] border text-[13px] font-semibold transition",
                      isActive && "ring-2 ring-[#0758d9] ring-offset-1",
                      isRight &&
                        "border-[#86efac] bg-[#ecfdf3] text-[#067647]",
                      isWrong &&
                        "border-[#fca5a5] bg-[#fef2f2] text-[#b42318]",
                      !ans &&
                        (isActive
                          ? "border-[#0758d9] bg-[#eef3ff] text-[#0758d9]"
                          : "border-[#e4e7ec] bg-[#f8f9fc] text-[#344054] hover:bg-[#eef2ff]")
                    )}
                  >
                    {pos}
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
