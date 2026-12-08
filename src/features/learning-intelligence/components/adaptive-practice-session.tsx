"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { MediaImage } from "@/components/ui/media-image";
import { AnswerOption, type AnswerOptionState } from "@/features/practice/components/question-session/answer-option";
import { ExplanationPanel } from "@/features/practice/components/question-session/explanation-panel";
import { QuestionSessionShell } from "@/features/practice/components/question-session/question-session-shell";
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
      <div className="font-dts mx-auto w-full max-w-[1280px] px-6 py-12">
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
          <div className="mx-auto size-16 rounded-2xl bg-[#eef2ff] text-[#0758d9] flex items-center justify-center">
            <CheckCircle2 className="size-9" />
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
              <div className="mt-2 text-3xl font-extrabold text-[#0b1427]">
                {answeredCount} / {questions.length}
              </div>
            </div>
            <div className="rounded-xl border border-[#dce2ee] bg-[#f8faff] p-5 text-center">
              <div className="text-sm font-semibold text-[#475467]">Số câu đúng</div>
              <div className="mt-2 text-3xl font-extrabold text-[#0758d9]">
                {correctCount}
              </div>
            </div>
            <div className="rounded-xl border border-[#dce2ee] bg-[#f8faff] p-5 text-center">
              <div className="text-sm font-semibold text-[#475467]">Tỷ lệ chính xác</div>
              <div className="mt-2 text-3xl font-extrabold text-[#0b1427]">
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
    <div className="font-dts min-h-[calc(100vh-68px)] bg-[#f7f6fb] text-[#101828]">
      {/* Header nhỏ gọn phía trên */}
      <header className="border-b border-[#e3e7ee] bg-white">
        <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-4 px-6 py-4 lg:px-8">
          <div className="flex items-center gap-4 min-w-0">
            <Link
              href="/adaptive-learning"
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#dce2ee] bg-white px-4 text-sm font-semibold text-[#344054] transition hover:bg-[#f8faff] hover:text-[#0758d9]"
            >
              <ArrowLeft className="size-4" />
              Đề xuất ôn tập
            </Link>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-[#0b1427] truncate">
                {pageTitle}
              </h1>
              <p className="text-sm text-[#475467]">
                Hạng {licenseClass} · {questions.length} câu hỏi ưu tiên
              </p>
            </div>
          </div>

          <Button
            onClick={() => void handleFinishSession()}
            disabled={submittingFinish}
            className="h-10 px-5 rounded-xl bg-[#0758d9] hover:bg-[#0649b8] text-white text-sm font-semibold cursor-pointer"
          >
            {submittingFinish ? (
              <>
                <Loader2 className="size-4 mr-2 animate-spin" /> Đang lưu...
              </>
            ) : (
              <>
                <Check className="size-4 mr-2" /> Hoàn thành bài ôn
              </>
            )}
          </Button>
        </div>
      </header>

      <QuestionSessionShell>
        {/* Cột trái: Nội dung câu hỏi */}
        <section className="rounded-2xl border border-[#dce2ee] bg-white p-6 sm:p-8 shadow-sm flex flex-col justify-between">
          {currentQuestion && (
            <div>
              {/* Thanh thông tin câu hỏi */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#eaecf0] pb-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-[#eef2ff] px-3 py-1.5 text-xs sm:text-sm font-bold text-[#0758d9]">
                    CÂU {currentIndex + 1} / {questions.length}
                  </span>
                  <span className="rounded-lg bg-[#f2f4f7] px-3 py-1.5 text-xs sm:text-sm font-semibold text-[#344054]">
                    {skillLabel}
                  </span>
                  {currentQuestion.isCritical && (
                    <span className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-1.5 text-xs sm:text-sm font-semibold text-rose-700">
                      Câu điểm liệt
                    </span>
                  )}
                </div>

                <span className="text-xs sm:text-sm font-medium text-[#667085]">
                  Mã câu #{currentQuestion.id}
                </span>
              </div>

              {/* Nội dung câu hỏi */}
              <h2 className="mt-6 text-[18px] sm:text-[20px] font-bold leading-[1.6] text-[#0b1427]">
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
              <div className="mt-6 space-y-3">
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
                      onClick={() => handleSelectOption(option.label)}
                    />
                  );
                })}
              </div>

              {/* Giải thích chi tiết và nút hỏi Trợ lý học tập */}
              {currentAnswer && (
                <div className="mt-5">
                  <ExplanationPanel
                    isCorrect={currentAnswer.isCorrect}
                    selectedAnswer={currentAnswer.selectedAnswer}
                    correctAnswer={currentQuestion.correctAnswer}
                    explanation={currentQuestion.explanation}
                  />

                  <div className="mt-3 flex justify-end">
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
                      className="inline-flex items-center gap-2 rounded-xl border border-[#d8e0f1] bg-[#eef2ff] px-4 py-2 text-sm font-semibold text-[#0758d9] transition hover:bg-[#e0e7ff] cursor-pointer"
                    >
                      <Bot className="size-4" />
                      Hỏi trợ lý học tập về câu này
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Điều hướng Câu trước / Câu tiếp */}
          <div className="mt-8 border-t border-[#eaecf0] pt-5 flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              disabled={currentIndex <= 0}
              onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
              className="inline-flex h-11 min-w-[124px] items-center justify-center gap-2 rounded-xl bg-[#f2f4f7] px-4 text-sm sm:text-base font-semibold text-[#344054] transition hover:bg-[#e5e7eb] disabled:pointer-events-none disabled:opacity-40 cursor-pointer"
            >
              <ArrowLeft className="size-4" />
              Câu trước
            </button>

            <div className="min-w-[180px] text-center">
              <p className="text-sm font-medium text-[#475467]">
                Đã làm:{" "}
                <strong className="font-bold text-[#0758d9]">{answeredCount}</strong> /{" "}
                {questions.length} câu
              </p>
              <div className="mx-auto mt-2 h-2 w-[160px] overflow-hidden rounded-full bg-[#e7eaf4]">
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
                className="inline-flex h-11 min-w-[124px] items-center justify-center gap-2 rounded-xl bg-[#0758d9] px-4 text-sm sm:text-base font-semibold text-white transition hover:bg-[#0649b8] cursor-pointer"
              >
                Câu tiếp
                <ArrowRight className="size-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submittingFinish}
                onClick={() => void handleFinishSession()}
                className="inline-flex h-11 min-w-[140px] items-center justify-center gap-2 rounded-xl bg-[#0758d9] px-5 text-sm sm:text-base font-semibold text-white transition hover:bg-[#0649b8] disabled:opacity-50 cursor-pointer"
              >
                Hoàn thành
                <Check className="size-4" />
              </button>
            )}
          </div>
        </section>

        {/* Cột phải: Bảng chọn câu hỏi */}
        <aside className="lg:sticky lg:top-7 self-start rounded-2xl border border-[#dce2ee] bg-white p-6 shadow-sm space-y-5">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#0b1427]">
              Danh sách câu hỏi
            </h3>
            <p className="text-sm text-[#475467] mt-0.5">
              Đã trả lời đúng {correctCount}/{answeredCount} câu
            </p>
          </div>

          <div className="grid grid-cols-5 gap-2.5">
            {questions.map((q, idx) => {
              const ans = answers[q.id];
              const isCurrent = idx === currentIndex;

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={cn(
                    "h-10 rounded-xl text-sm font-bold transition border cursor-pointer",
                    isCurrent && "ring-2 ring-[#0758d9] ring-offset-1",
                    ans
                      ? ans.isCorrect
                        ? "border-[#18a566] bg-[#effaf4] text-[#087443]"
                        : "border-[#e34848] bg-[#fff3f2] text-[#b42318]"
                      : isCurrent
                      ? "border-[#0758d9] bg-[#eef2ff] text-[#0758d9]"
                      : "border-[#dce2ee] bg-[#f8fafc] text-[#344054] hover:bg-[#eef2ff]"
                  )}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap gap-3 pt-2 border-t border-[#eaecf0] text-xs font-medium text-[#475467]">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded bg-[#effaf4] border border-[#18a566]" /> Đúng
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded bg-[#fff3f2] border border-[#e34848]" /> Sai
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded bg-[#f8fafc] border border-[#dce2ee]" /> Chưa làm
            </span>
          </div>
        </aside>
      </QuestionSessionShell>
    </div>
  );
}
