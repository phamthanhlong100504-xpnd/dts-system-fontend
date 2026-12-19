"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ListChecks,
  Sparkles,
  Loader2,
  RefreshCw,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { MediaImage } from "@/components/ui/media-image";
import { AnswerOption, type AnswerOptionState } from "@/features/practice/components/question-session/answer-option";
import { ExplanationPanel } from "@/features/practice/components/question-session/explanation-panel";
import type { Question, QuestionOption } from "@/features/practice/practice-service";
import { useRAGStore } from "@/features/rag-chat/rag-store";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/auth-store";
import { useLicenseStore } from "@/stores/license-store";
import {
  createStudyPlan,
  fetchAdaptiveRecommendations,
  fetchPracticeQuestionById,
  startStudyPlanSession,
  syncExamAttemptToAi,
} from "../learning-intelligence-service";
import { SKILL_METADATA_MAP, type RecommendedQuestionItem } from "../types";
import { learningIntelligenceKeys } from "../use-learning-intelligence";

interface LoadedAdaptiveQuestion {
  id: number;
  chapter?: number;
  questionText: string;
  options: { label: string; text: string }[];
  isCritical: boolean;
  imageUrl?: string;
  mediaFileId?: string;
  correctAnswer: string;
  explanation?: string;
  skillCode: string;
  priorityScore: number;
  reason: string;
}

interface AnswerRecord {
  selectedAnswer: string;
  isCorrect: boolean;
  answeredAt: string;
}

interface StoredPlanPayload {
  planId: string;
  practiceSessionId?: string;
  licenseClass?: string;
  mode?: string;
  reason?: string;
  questions?: RecommendedQuestionItem[];
}

const OPTION_LABELS = ["A", "B", "C", "D"];

function normalizeOptions(rawOptions?: QuestionOption[]) {
  const options = Array.isArray(rawOptions) ? rawOptions : [];
  return options.map((option, index) => {
    const fallback = OPTION_LABELS[index] ?? String.fromCharCode(65 + index);
    return {
      label: (option.label?.trim() || fallback).toUpperCase(),
      text: option.text?.trim() ?? "",
    };
  });
}

function buildLoadedQuestion(
  q: Question | null,
  rec: RecommendedQuestionItem
): LoadedAdaptiveQuestion | null {
  if (!q || q.id == null || !q.questionText || !Array.isArray(q.options)) {
    return null;
  }
  const options = normalizeOptions(q.options);
  if (options.length < 2) return null;

  return {
    id: q.id,
    chapter: q.chapter,
    questionText: q.questionText,
    options,
    isCritical: Boolean(q.isCritical),
    imageUrl: q.imageUrl,
    mediaFileId: q.mediaFileId,
    correctAnswer: (q.correctAnswer ?? "").trim().toUpperCase(),
    explanation: q.explanation ?? undefined,
    skillCode: rec.skillCode,
    priorityScore: rec.priorityScore,
    reason: rec.reason,
  };
}

export function AdaptivePracticeSession() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const storeLicense = useLicenseStore((state) => state.selectedLicense);

  const planIdParam = searchParams.get("planId")?.trim() || "";
  const modeParam = searchParams.get("mode")?.trim() || "adaptive";
  const skillsParam = searchParams.get("skills")?.trim() || "";
  const licenseClass = (searchParams.get("licenseClass")?.trim() || storeLicense || "B").toUpperCase();

  const dueSkillFilter = useMemo(
    () =>
      skillsParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    [skillsParam]
  );

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, AnswerRecord>>({});
  const [finished, setFinished] = useState(false);
  const [submittingFinish, setSubmittingFinish] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);

  const sessionQuery = useQuery({
    queryKey: [
      "learning-intelligence",
      "adaptive-practice-session",
      planIdParam,
      modeParam,
      licenseClass,
      skillsParam,
      reloadNonce,
    ] as const,
    staleTime: Infinity,
    retry: 1,
    queryFn: async () => {
      let targetPlanId = planIdParam;
      let targetSessionId = "";
      let candidateItems: RecommendedQuestionItem[] = [];

      // 1. Kiểm tra nếu đã có kế hoạch vừa tạo trong sessionStorage (trừ khi bấm Làm bài mới)
      if (targetPlanId && reloadNonce === 0 && typeof window !== "undefined") {
        const raw = sessionStorage.getItem(`dts:adaptive-session:${targetPlanId}`);
        if (raw) {
          try {
            const parsed = JSON.parse(raw) as StoredPlanPayload;
            if (Array.isArray(parsed.questions) && parsed.questions.length > 0) {
              candidateItems = parsed.questions;
              targetSessionId = parsed.practiceSessionId || parsed.planId;
            }
          } catch {
            // Bỏ qua cache lỗi và tạo mới bên dưới
          }
        }
      }

      // 2. Nếu chưa có sẵn trong sessionStorage (nhấn "Ôn luyện ngay", F5 hoặc Làm bài mới)
      if (candidateItems.length === 0) {
        const isDueMode = modeParam === "due" && dueSkillFilter.length > 0;
        const plan = await createStudyPlan(licenseClass, isDueMode ? 30 : 15);
        targetPlanId = plan.planId;
        targetSessionId = plan.planId;

        try {
          const started = await startStudyPlanSession(
            plan.planId,
            `plan-start:${plan.planId}`
          );
          if (started.practiceSessionId) {
            targetSessionId = started.practiceSessionId;
          }
          if (Array.isArray(started.questionSnapshot) && started.questionSnapshot.length > 0) {
            candidateItems = started.questionSnapshot;
          } else {
            candidateItems = plan.questions;
          }
        } catch {
          candidateItems = plan.questions;
        }

        if (isDueMode) {
          const dueSet = new Set(dueSkillFilter);
          const matchingDue = candidateItems.filter((item) => dueSet.has(item.skillCode));
          const others = candidateItems.filter((item) => !dueSet.has(item.skillCode));

          if (matchingDue.length < 10) {
            try {
              const extra = await fetchAdaptiveRecommendations(licenseClass, 40);
              const existingIds = new Set(matchingDue.map((i) => i.practiceQuestionId));
              for (const rec of extra.items) {
                if (dueSet.has(rec.skillCode) && !existingIds.has(rec.practiceQuestionId)) {
                  matchingDue.push(rec);
                  existingIds.add(rec.practiceQuestionId);
                }
              }
            } catch {
              // Giữ nguyên danh sách hiện có
            }
          }

          candidateItems = [...matchingDue, ...others].slice(0, 15);
        } else {
          candidateItems = candidateItems.slice(0, 15);
        }
      }

      if (candidateItems.length === 0) {
        throw new Error("Hiện chưa có câu hỏi phù hợp để tạo bài ôn tập cho hạng bằng này.");
      }

      // 3. Tải nội dung chi tiết từng câu hỏi từ Practice Service
      const fetchedDetails = await Promise.all(
        candidateItems.map(async (item) => {
          const detail = await fetchPracticeQuestionById(item.practiceQuestionId);
          return buildLoadedQuestion(detail, item);
        })
      );

      const validQuestions = fetchedDetails.filter(
        (item): item is LoadedAdaptiveQuestion => item !== null
      );

      if (validQuestions.length === 0) {
        throw new Error("Không tải được nội dung câu hỏi từ máy chủ. Vui lòng thử lại.");
      }

      return {
        sessionId: targetSessionId || targetPlanId || crypto.randomUUID(),
        questions: validQuestions,
      };
    },
  });

  const loading = sessionQuery.isPending;
  const error = sessionQuery.isError
    ? sessionQuery.error instanceof Error
      ? sessionQuery.error.message
      : "Không thể khởi tạo bài ôn tập lúc này. Vui lòng thử lại."
    : null;
  const sessionId = sessionQuery.data?.sessionId ?? "";
  const questions = sessionQuery.data?.questions ?? [];

  const handleRestartSession = () => {
    setAnswers({});
    setCurrentIndex(0);
    setFinished(false);
    setReloadNonce((n) => n + 1);
  };

  const currentQuestion = questions[currentIndex];
  const currentAnswer = currentQuestion ? answers[currentQuestion.id] : undefined;
  const answeredCount = Object.keys(answers).length;
  const correctCount = Object.values(answers).filter((a) => a.isCorrect).length;
  const progressPercent = questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  const handleSelectOption = (optionLabel: string) => {
    if (!currentQuestion || currentAnswer || finished) return;
    const normalized = optionLabel.trim().toUpperCase();
    const isCorrect =
      Boolean(currentQuestion.correctAnswer) &&
      normalized === currentQuestion.correctAnswer;

    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: {
        selectedAnswer: normalized,
        isCorrect,
        answeredAt: new Date().toISOString(),
      },
    }));
  };

  const handleFinishSession = async () => {
    if (submittingFinish) return;
    setSubmittingFinish(true);

    try {
      const answeredEntries = questions
        .map((q) => ({ question: q, answer: answers[q.id] }))
        .filter((entry): entry is { question: LoadedAdaptiveQuestion; answer: AnswerRecord } =>
          Boolean(entry.answer)
        );

      if (user?.id && answeredEntries.length > 0) {
        const activeSessionId = sessionId || crypto.randomUUID();
        await syncExamAttemptToAi({
          userId: user.id,
          licenseClass,
          activityType: "THEORY_PRACTICE",
          sessionId: activeSessionId,
          items: answeredEntries.map(({ question, answer }) => ({
            practiceQuestionId: question.id,
            outcome: answer.isCorrect ? "CORRECT" : "INCORRECT",
            sourceOutcomeKey: `adaptive:${activeSessionId}:${question.id}:${answer.answeredAt}`,
          })),
        });

        await queryClient.invalidateQueries({
          queryKey: learningIntelligenceKeys.all,
        });
      }

      setFinished(true);
      toast.success("Đã ghi nhận kết quả và cập nhật mức độ nắm vững của bạn!");
    } catch {
      // Vẫn cho phép xem kết quả phiên ôn tập ngay cả khi đồng bộ nền gặp sự cố tạm thời
      setFinished(true);
    } finally {
      setSubmittingFinish(false);
    }
  };

  const pageTitle =
    modeParam === "due" ? "Ôn tập củng cố kiến thức" : "Bài ôn tập cá nhân hóa";

  if (loading) {
    return (
      <div className="font-dts mx-auto w-full max-w-[1320px] px-6 py-12">
        <div className="rounded-2xl border border-[#dce2ee] bg-white p-12 text-center shadow-sm">
          <Loader2 className="mx-auto size-10 animate-spin text-[#0758d9]" />
          <h2 className="mt-4 text-xl font-bold text-[#0b1427]">
            Đang chuẩn bị bộ câu hỏi ôn tập...
          </h2>
          <p className="mt-2 text-base text-[#475467]">
            Hệ thống đang lựa chọn các câu hỏi phù hợp nhất cho hạng{" "}
            <strong>{licenseClass}</strong>.
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="font-dts mx-auto w-full max-w-[760px] px-6 py-12">
        <div className="rounded-2xl border border-rose-200 bg-white p-10 text-center shadow-sm">
          <AlertCircle className="mx-auto size-10 text-rose-600" />
          <h2 className="mt-4 text-xl font-bold text-[#0b1427]">
            Chưa thể bắt đầu bài ôn tập
          </h2>
          <p className="mt-2 text-base text-[#475467]">{error}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/adaptive-learning">
              <Button variant="outline" className="h-11 px-5 rounded-xl border-[#dce2ee] text-[#344054]">
                <ArrowLeft className="size-4 mr-2" /> Quay lại Đề xuất
              </Button>
            </Link>
            <Button
              onClick={handleRestartSession}
              className="h-11 px-5 rounded-xl bg-[#0758d9] hover:bg-[#0649b8] text-white"
            >
              <RefreshCw className="size-4 mr-2" /> Thử lại
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (finished) {
    const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
    const practicedTopics = Array.from(
      new Set(
        questions
          .filter((q) => Boolean(answers[q.id]))
          .map((q) => SKILL_METADATA_MAP[q.skillCode]?.name || q.skillCode)
      )
    );

    return (
      <div className="font-dts mx-auto w-full max-w-[820px] px-6 py-10 text-[#0b1427]">
        <div className="rounded-2xl border border-[#dce2ee] bg-white p-8 sm:p-10 shadow-sm text-center space-y-6">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#eef4ff] text-[#0758d9]">
            <BookOpen className="size-7" aria-hidden="true" />
          </div>

          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0b1427]">
              Hoàn thành bài ôn tập
            </h1>
            <p className="mt-2 text-base text-[#475467]">
              Kết quả của bạn đã được cập nhật vào biểu đồ năng lực hạng <strong>{licenseClass}</strong>.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
            <div className="rounded-xl border border-[#dce2ee] bg-[#f8faff] p-5 text-center">
              <div className="text-sm font-semibold text-[#475467]">Số câu đã làm</div>
              <div className="mt-2 text-[28px] font-bold text-[#0758d9]">
                {answeredCount} / {questions.length}
              </div>
            </div>
            <div className="rounded-xl border border-[#dce2ee] bg-[#f8faff] p-5 text-center">
              <div className="text-sm font-semibold text-[#475467]">Số câu đúng</div>
              <div className="mt-2 text-[28px] font-bold text-[#0758d9]">
                {correctCount}
              </div>
            </div>
            <div className="rounded-xl border border-[#dce2ee] bg-[#f8faff] p-5 text-center">
              <div className="text-sm font-semibold text-[#475467]">Tỷ lệ chính xác</div>
              <div className="mt-2 text-[28px] font-bold text-[#0758d9]">
                {accuracy}%
              </div>
            </div>
          </div>

          {practicedTopics.length > 0 && (
            <div className="rounded-xl border border-[#eaecf0] bg-[#f8fafc] p-5 text-left">
              <div className="text-sm font-semibold text-[#344054] mb-2.5">
                Các chủ đề vừa ôn tập:
              </div>
              <div className="flex flex-wrap gap-2">
                {practicedTopics.map((topic) => (
                  <span
                    key={topic}
                    className="rounded-lg bg-[#eef2ff] px-3 py-1.5 text-sm font-semibold text-[#0758d9]"
                  >
                    {topic}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link href="/adaptive-learning">
              <Button className="h-11 px-6 rounded-xl bg-[#0758d9] hover:bg-[#0649b8] text-white text-base font-semibold cursor-pointer">
                <ArrowLeft className="size-4 mr-2" /> Quay lại Đề xuất ôn tập
              </Button>
            </Link>
            <Button
              variant="outline"
              onClick={handleRestartSession}
              className="h-11 px-6 rounded-xl border-[#d8e0f1] text-[#0758d9] hover:bg-[#eef2ff] text-base font-semibold cursor-pointer"
            >
              <RefreshCw className="size-4 mr-2" /> Làm bài ôn tập mới
            </Button>
          </div>
        </div>
      </div>
    );
  }

  const skillLabel = currentQuestion
    ? SKILL_METADATA_MAP[currentQuestion.skillCode]?.name || currentQuestion.skillCode
    : "";

  return (
    <div className="font-dts min-h-[calc(100vh-68px)] bg-[#f7f7fb] text-[#10192c]">
      <header className="mx-auto mb-6 w-full max-w-[1320px] px-4 pt-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <Link
              href="/adaptive-learning"
              aria-label="Quay lại đề xuất ôn tập"
              title="Quay lại đề xuất ôn tập"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-[#dce2ee] bg-white text-[#475569] transition-colors hover:border-[#adc7f4] hover:bg-[#eff5ff] hover:text-[#0758d9]"
            >
              <ArrowLeft className="size-5" />
            </Link>
            <div className="min-w-0">
              <h1 className="text-[22px] font-bold leading-tight tracking-[-0.025em] sm:text-[26px]">
                {pageTitle}
              </h1>
              <p className="mt-1.5 text-[15px] text-[#475569]">
                Hạng {licenseClass} · {questions.length} câu hỏi ưu tiên
              </p>
            </div>
          </div>

          <Button
            onClick={() => void handleFinishSession()}
            disabled={submittingFinish}
            className="h-11 px-5 gap-2 rounded-[10px] bg-[#0758d9] hover:bg-[#0649b8] text-white text-[15px] font-semibold cursor-pointer max-sm:w-full"
          >
            {submittingFinish ? (
              <>
                <Loader2 className="size-4 animate-spin" /> Đang lưu...
              </>
            ) : (
              "Hoàn thành bài ôn"
            )}
          </Button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1320px] px-4 sm:px-6 pb-10 grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_352px]">
        {/* Cột trái: Nội dung câu hỏi */}
        <section className="rounded-2xl border border-[#dce2ee] bg-white shadow-[0_3px_12px_rgba(31,41,55,0.05)] min-w-0 p-4 sm:px-[26px] sm:py-6">
          {currentQuestion && (
            <div>
              {/* Thanh thông tin câu hỏi */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e4eaf3] pb-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-[#eef2ff] px-3 py-1.5 text-[14px] font-semibold text-[#0758d9]">
                    Câu {currentIndex + 1} / {questions.length}
                  </span>
                  <span className="rounded-lg bg-[#f2f4f7] px-3 py-1.5 text-[14px] font-semibold text-[#475569] break-words">
                    {skillLabel}
                  </span>
                  {currentQuestion.isCritical && (
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 border border-rose-100 px-3 py-1.5 text-[14px] font-semibold text-rose-700">
                      <TriangleAlert className="size-3.5" /> Câu điểm liệt
                    </span>
                  )}
                </div>

                <span className="text-[14px] font-medium text-[#526482]">
                  Mã câu {currentQuestion.id}
                </span>
              </div>

              {/* Nội dung câu hỏi */}
              <h2 className="mt-5 text-[15px] font-semibold leading-6 break-words">
                {currentQuestion.questionText}
              </h2>

              {/* Hình ảnh minh họa nếu có */}
              {(currentQuestion.mediaFileId || currentQuestion.imageUrl) && (
                <div className="mt-5 flex justify-center">
                  <MediaImage
                    src={currentQuestion.mediaFileId ?? currentQuestion.imageUrl}
                    alt={`Hình minh họa câu ${currentQuestion.id}`}
                    className="max-h-[320px] max-w-full rounded-xl border border-[#dce2ee] object-contain"
                  />
                </div>
              )}

              {/* Các lựa chọn đáp án */}
              <div className="mt-5 space-y-3
                [&>button]:min-h-16 [&>button]:rounded-xl [&>button:enabled]:cursor-pointer
                [&>button:focus-visible]:outline-2 [&>button:focus-visible]:outline-offset-2 [&>button:focus-visible]:outline-[#0758d9]
                [&>button>span:first-child]:size-8 [&>button>span:first-child]:rounded-lg
                [&>button>span:first-child]:border [&>button>span:first-child]:border-current/15
                [&>button>span:first-child]:text-[14px] [&>button>span:first-child]:font-medium
                [&>button:enabled>span:first-child]:bg-[#eef0f5] [&>button:enabled>span:first-child]:text-[#344054]
                [&>button>span:nth-child(2)]:break-words [&>button>span:nth-child(2)]:text-[15px]
                [&>button>span:nth-child(2)]:font-medium [&>button:disabled]:opacity-100 [&>button.opacity-60>span]:text-[#66748a]">
                {currentQuestion.options.map((option) => {
                  const answered = Boolean(currentAnswer);
                  const isSelected = currentAnswer?.selectedAnswer === option.label;
                  const isCorrectOption =
                    Boolean(currentQuestion.correctAnswer) &&
                    option.label === currentQuestion.correctAnswer;

                  let state: AnswerOptionState = "neutral";
                  if (answered) {
                    if (isCorrectOption) state = "correct";
                    else if (isSelected) state = "wrong";
                    else state = "disabled";
                  }

                  return (
                    <AnswerOption
                      key={option.label}
                      label={option.label}
                      text={option.text}
                      state={state}
                      disabled={answered}
                      selectedLabel={currentAnswer?.selectedAnswer}
                      showFeedbackBadge={false}
                      subtleStatusIndicator
                      onClick={() => handleSelectOption(option.label)}
                    />
                  );
                })}
              </div>

              {/* Giải thích chi tiết và nút hỏi Trợ lý học tập */}
              {currentAnswer && (
                <div className="relative mt-5 [&>div:first-of-type]:bg-[#f4f6ff] [&>div:first-of-type]:border-[#dee6f7]
                  [&_h3]:text-[15.5px] [&_p]:text-[14.5px] [&_p]:leading-[1.7] sm:[&_h3]:pr-36">
                  <span className="sr-only" role="status">
                    Bạn chọn {currentAnswer.selectedAnswer}. Đáp án đúng là {currentQuestion.correctAnswer}.
                  </span>
                  <ExplanationPanel
                    showStatusSummary={false}
                    showAnswerSummary={false}
                    isCorrect={currentAnswer.isCorrect}
                    selectedAnswer={currentAnswer.selectedAnswer}
                    correctAnswer={currentQuestion.correctAnswer}
                    explanation={currentQuestion.explanation}
                  />

                  <div className="mt-2 flex justify-end sm:absolute sm:right-4 sm:top-3 sm:mt-0">
                    <button
                      type="button"
                      onClick={() =>
                        useRAGStore.getState().openWithQuestion(
                          currentQuestion.id,
                          currentQuestion.questionText,
                          {
                            selectedAnswer: currentAnswer.selectedAnswer,
                            isCorrect: currentAnswer.isCorrect,
                          }
                        )
                      }
                      className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-[#d5e2fb] bg-white px-3 text-[13.5px] font-semibold text-[#0758d9] transition-colors hover:bg-[#e8efff]"
                    >
                      <Sparkles className="size-4" aria-hidden="true" />
                      Hỏi trợ lý AI
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Điều hướng Câu trước / Câu tiếp */}
          <div className="mt-6 border-t border-[#e4eaf3] pt-4 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={currentIndex <= 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="inline-flex h-10 sm:min-w-[114px] items-center justify-center gap-2 rounded-[10px] bg-[#f7f9fc] border border-[#dce2ee] px-2 sm:px-3.5 text-[15px] font-semibold text-[#344054] transition hover:bg-[#e5e7eb] disabled:pointer-events-none disabled:text-[#8795ae] cursor-pointer"
            >
              <ArrowLeft className="size-4" />
              Câu trước
            </button>

            <div className="order-first w-full sm:order-none sm:w-[186px] text-center">
              <p className="text-[14.5px] font-medium text-[#475467]">
                Đã làm{" "}
                <strong className="font-semibold text-[#0758d9]">{answeredCount}</strong> /{" "}
                {questions.length} câu
              </p>
              <div className="mx-auto mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#e7eaf4]">
                <div
                  className="h-full rounded-full bg-[#0758d9] transition-[width]"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            {currentIndex < questions.length - 1 ? (
              <button
                type="button"
                onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                className="inline-flex h-10 sm:min-w-[114px] items-center justify-center gap-2 rounded-[10px] bg-[#0758d9] px-2 sm:px-4 text-[15px] font-semibold text-white transition hover:bg-[#0649b8] cursor-pointer"
              >
                Câu tiếp
                <ArrowRight className="size-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submittingFinish}
                onClick={() => void handleFinishSession()}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] bg-[#0758d9] px-2 sm:px-4 text-[15px] font-semibold text-white transition hover:bg-[#0649b8] disabled:opacity-50 cursor-pointer"
              >
                Hoàn thành
              </button>
            )}
          </div>
        </section>

        {/* Cột phải: Bảng chọn câu hỏi */}
        <aside className="lg:sticky lg:top-24 self-start rounded-2xl border border-[#dce2ee] bg-white shadow-[0_3px_12px_rgba(31,41,55,0.05)] p-4 sm:px-[22px] sm:py-5 space-y-5">
          <div className="flex items-center gap-2.5 border-b border-[#e4eaf3] pb-4">
            <span className="inline-flex size-8 items-center justify-center rounded-[9px] bg-[#eef4ff] text-[#0758d9]">
              <ListChecks className="size-[19px]" aria-hidden="true" />
            </span>
            <h3 className="text-[17.5px] font-bold tracking-[-0.015em]">Danh sách câu hỏi</h3>
          </div>

          <div className="grid grid-cols-5 gap-2 sm:gap-x-3 sm:gap-y-2.5">
            {questions.map((q, idx) => {
              const ans = answers[q.id];
              const isCurrent = idx === currentIndex;

              return (
                <button
                  key={q.id}
                  type="button"
                  aria-current={isCurrent ? "step" : undefined}
                  aria-label={`Câu ${idx + 1}, ${ans ? (ans.isCorrect ? "đúng" : "sai") : "chưa làm"}`}
                  onClick={() => setCurrentIndex(idx)}
                  className={cn(
                    "h-11 rounded-[10px] text-[15px] font-semibold transition-colors border cursor-pointer",
                    isCurrent && "ring-2 ring-[#0758d9] ring-offset-2",
                    ans
                      ? ans.isCorrect
                        ? "border-[#18a566] bg-[#effaf4] text-[#087443]"
                        : "border-[#e34848] bg-[#fff3f2] text-[#b42318]"
                      : isCurrent
                      ? "border-transparent bg-[#eef4ff] text-[#0758d9]"
                      : "border-[#e0e6f2] bg-[#f6f8fc] text-[#475569] hover:bg-[#eef2ff]"
                  )}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-x-2 gap-y-3 border-t border-[#e4eaf3] pt-4 text-[14px] font-medium text-[#475569]">
            <span className="inline-flex items-center gap-2">
              <span className="size-3 rounded border-2 border-[#0758d9] bg-[#eef4ff]" /> Đang xem
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-3 rounded border border-[#dce2ee] bg-[#f6f8fc]" />
              Chưa làm ({questions.length - answeredCount})
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-3 rounded border border-[#18a566] bg-[#effaf4]" /> Đúng ({correctCount})
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="size-3 rounded border border-[#e34848] bg-[#fff3f2]" /> Sai ({answeredCount - correctCount})
            </span>
          </div>
        </aside>
      </main>
    </div>
  );
}
