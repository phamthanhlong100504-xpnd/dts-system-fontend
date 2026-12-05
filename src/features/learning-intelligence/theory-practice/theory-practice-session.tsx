"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, Pause, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuestionImage } from "@/components/ui/question-image";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { AnswerOption, type AnswerOptionState } from "@/features/practice/components/question-session/answer-option";
import { ExplanationPanel } from "@/features/practice/components/question-session/explanation-panel";
import { QuestionSessionShell } from "@/features/practice/components/question-session/question-session-shell";
import { questionSessionStyles as styles } from "@/features/practice/components/question-session/question-session-presentation";
import { cn } from "@/lib/utils";
import { practiceExecutionHref } from "../practice-result/practice-result";
import { learningLink, workspaceCard, workspaceProgress, workspaceMeta, learningType } from "../workspace/learning-presentation";
import { theoryFeedbackFor, theoryProgress, type TheoryFeedback, type TheoryQuestion, type TheorySession } from "./theory-session";
import type { TheorySessionController } from "./theory-session-controller";

const primary = styles.next;

export function TheoryPracticeNotice({ detail }: { detail?: string }) {
  return (
    <section className="font-dts mx-auto w-full max-w-[720px] px-6 py-10">
      <Link href="/practice/ai/recommendations" className={learningLink}>
        <ArrowLeft className="size-3.5" aria-hidden="true" /> Quay lại bài luyện đề xuất
      </Link>
      <div className={cn(workspaceCard, "mt-2 space-y-3")}>
        <h1 className={learningType.pageTitle}>Luyện lý thuyết cá nhân hóa</h1>
        <p className={learningType.body}>{detail ?? "Phiên luyện hiện chưa khả dụng."}</p>
      </div>
    </section>
  );
}

export function TheoryPracticeSession({ controller, onViewResult }: {
  controller: TheorySessionController;
  onViewResult?: (resultId: string) => void;
}) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  const [confirmFinish, setConfirmFinish] = useState(false);

  if (state.phase === "unavailable") return <TheoryPracticeNotice detail="Chưa thể xác nhận phiên luyện của tài khoản và hạng đang chọn." />;

  const { session } = state;
  const current = session.questions.findIndex(({ id }) => id === session.cursor);
  const question = session.questions[current];
  const feedback = theoryFeedbackFor(session, question.id);
  const progress = theoryProgress(session);
  const active = state.phase === "ready" && session.status === "active";
  const finished = session.status === "finished";
  const resultId = session.resultId;
  const resultHref = resultId ? practiceExecutionHref(session.executionId, "theory", true) : null;
  const canAnswer = active && (!feedback || session.canEditAnswered === true);

  function jump(index: number) {
    const target = session.questions[index];
    if (target && active) void controller.execute({ kind: "cursor", questionId: target.id });
  }

  function finish() {
    if (progress.unanswered) setConfirmFinish(true);
    else void controller.execute({ kind: "finish" });
  }

  return (
    <section className={cn(styles.page, "dark:bg-background dark:text-foreground")}>
      <header className={cn(styles.header, "dark:border-border dark:bg-card")}>
        <div className="mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-3 px-6 py-4 lg:px-8">
          <div className="flex min-w-0 items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-[9px] bg-[#eaf1ff] text-[#0758d9]" aria-hidden="true">
              <BookOpen className="size-4" />
            </span>
            <div className="min-w-0">
              <h1 className={cn(styles.title, "whitespace-normal dark:text-foreground")}>{session.title}</h1>
              <p className={workspaceMeta}>Hạng {session.scope.licenseClass} · Lý thuyết</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {session.status === "paused" && (
              <Button type="button" className={primary} disabled={state.phase !== "ready"}
                onClick={() => void controller.execute({ kind: "resume" })}>Tiếp tục luyện</Button>
            )}
            {session.status === "active" && (
              <>
                <Button type="button" variant="outline" className="min-h-10" disabled={!active}
                  onClick={() => void controller.execute({ kind: "pause" })}>
                  <Pause className="size-4" aria-hidden="true" /> Tạm dừng
                </Button>
                <Button type="button" className={primary} disabled={!active} onClick={finish}>Hoàn thành</Button>
              </>
            )}
          </div>
        </div>
      </header>

      {finished ? (
        <section className={cn(workspaceCard, "mx-auto mt-6 w-full max-w-[720px] space-y-3")}>
          <h2 className={learningType.sectionTitle}>Bài luyện đã hoàn thành</h2>
          <p className={learningType.body}>Phiên luyện đã được xác nhận hoàn thành.</p>
          {resultId && (onViewResult
            ? <Button className={primary} onClick={() => onViewResult(resultId)}>Xem kết quả</Button>
            : resultHref && <Button asChild className={primary}><Link href={resultHref}>Xem kết quả</Link></Button>)}
          <Link href="/practice/ai" className={learningLink}>Về trung tâm học tập AI</Link>
        </section>
      ) : (
        <QuestionSessionShell as="div">
          <section className={cn(styles.questionCard, "min-w-0 gap-4 self-start dark:border-border dark:bg-card")}>
            {state.phase === "busy" && <p role="status" className={learningType.body}>Đang xác nhận thay đổi…</p>}
            {state.phase === "unconfirmed" && (
              <div role="status" className="space-y-2 rounded-[10px] border border-[#e1e5ed] p-3 dark:border-border">
                <p className={learningType.body}>Chưa xác nhận được thay đổi. Kiểm tra lại phiên trước khi tiếp tục.</p>
                <Button variant="outline" onClick={() => void controller.check()}>Kiểm tra lại</Button>
              </div>
            )}
            {state.phase === "ready" && state.rejected && (
              <p role="status" className={learningType.body}>Thay đổi chưa được lưu. Phiên đã được cập nhật theo trạng thái hệ thống.</p>
            )}
            {session.status === "paused" && state.phase === "ready" && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#e1e5ed] p-3 dark:border-border">
                <p role="status" className={learningType.body}>Đã tạm dừng và lưu vị trí làm bài.</p>
                <Link href="/practice/ai" className={learningLink}>Về trung tâm học tập AI</Link>
              </div>
            )}
            <p className={cn(styles.questionNumber, "self-start")}>Câu {current + 1} / {session.questions.length}</p>
            <h2 className={cn(styles.questionTitle, "break-words dark:text-foreground")}>{question.text}</h2>
            {question.image && <div className="mx-auto w-full max-w-[600px]"><QuestionImage src={question.image} alt="Minh họa câu hỏi" /></div>}
            <div className="space-y-3">
              {question.options.map((option, index) => (
                <AnswerOption
                  key={option.id}
                  label={optionLabel(index)}
                  text={option.text}
                  state={optionState(option.id, feedback)}
                  disabled={!canAnswer}
                  selectedLabel={feedback?.optionId === option.id ? "Bạn đã chọn" : undefined}
                  onClick={() => void controller.execute({ kind: "answer", questionId: question.id, optionId: option.id })}
                />
              ))}
            </div>
            {feedback && (
              <div role="status">
                <ExplanationPanel isCorrect={feedback.outcome === "correct"}
                  selectedAnswer={findOptionLabel(question, feedback.optionId)}
                  correctAnswer={findOptionLabel(question, feedback.correctOptionId)}
                  explanation={feedback.explanation} />
              </div>
            )}
            <div className="mt-auto flex flex-wrap justify-between gap-2 border-t border-[#e1e5ed] pt-4 dark:border-border">
              <Button type="button" variant="ghost" className={styles.previous} disabled={!active || current === 0}
                onClick={() => jump(current - 1)}>
                <ArrowLeft className="size-4" aria-hidden="true" /> Câu trước
              </Button>
              <Button type="button" className={primary} disabled={!active || current === session.questions.length - 1}
                onClick={() => jump(current + 1)}>
                Câu tiếp theo <ArrowRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </section>
          <TheoryProgressPanel session={session} active={active} onJump={jump} />
        </QuestionSessionShell>
      )}

      <AlertDialog open={confirmFinish && active} onOpenChange={setConfirmFinish}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hoàn thành bài luyện?</AlertDialogTitle>
            <AlertDialogDescription>
              Bạn còn {progress.unanswered} câu chưa trả lời. Các câu này sẽ được ghi nhận là chưa trả lời.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Tiếp tục làm bài</AlertDialogCancel>
            <AlertDialogAction onClick={() => void controller.execute({ kind: "finish" })}>Hoàn thành</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}

function optionLabel(index: number) {
  return index < 26 ? String.fromCharCode(65 + index) : String(index + 1);
}

function findOptionLabel(question: TheoryQuestion, id?: string) {
  const index = question.options.findIndex((option) => option.id === id);
  return index >= 0 ? optionLabel(index) : undefined;
}

function optionState(id: string, feedback?: TheoryFeedback): AnswerOptionState {
  if (!feedback) return "neutral";
  if (feedback.correctOptionId === id || (feedback.optionId === id && feedback.outcome === "correct")) return "correct";
  if (feedback.optionId === id && feedback.outcome === "wrong") return "wrong";
  return "neutral";
}

function TheoryProgressPanel({ session, active, onJump }: {
  session: TheorySession;
  active: boolean;
  onJump: (index: number) => void;
}) {
  const { answered, correct, wrong, unanswered } = theoryProgress(session);
  const total = session.questions.length;
  return (
    <aside className={cn(styles.navigator, "min-w-0 space-y-4 self-start lg:sticky lg:top-[84px] dark:border-border dark:bg-card")}>
      <div className="space-y-2">
        <h2 className={cn(styles.navigatorTitle, "dark:text-foreground")}>Tiến độ bài luyện</h2>
        <p className={learningType.body}>Đã trả lời {answered}/{total} câu</p>
        <progress aria-label="Tiến độ bài luyện" className={workspaceProgress} value={answered} max={total} />
      </div>
      <nav aria-label="Danh sách câu hỏi" className="grid grid-cols-5 gap-2 border-t border-[#e1e5ed] pt-4 dark:border-border">
        {session.questions.map(({ id }, index) => {
          const current = id === session.cursor;
          const outcome = theoryFeedbackFor(session, id)?.outcome;
          const name = outcome === "correct" ? "trả lời đúng" : outcome === "wrong" ? "trả lời sai" : "chưa trả lời";
          return (
            <button type="button" key={id} aria-current={current ? "step" : undefined}
              aria-label={`Câu ${index + 1}, ${name}`} disabled={!active} onClick={() => onJump(index)}
              className={cn(
                "inline-flex h-9 items-center justify-center gap-0.5 rounded-[8px] border text-[12px] font-semibold focus-visible:outline-2 focus-visible:outline-[#0758d9]",
                current ? "border-[#0758d9] bg-[#0758d9] text-white"
                  : outcome === "correct" ? "border-[#d7e2ff] bg-[#eef3ff] text-[#0758d9]"
                    : outcome === "wrong" ? "border-[#ffe0df] bg-[#fff3f2] text-[#b42318]"
                      : "border-[#e1e5ed] bg-[#f6f7fb] text-[#475467]",
              )}>
              {index + 1}
              {outcome === "correct" && <Check className="size-3" aria-hidden="true" />}
              {outcome === "wrong" && <X className="size-3" aria-hidden="true" />}
            </button>
          );
        })}
      </nav>
      <dl className={cn(learningType.body, "space-y-1 border-t border-[#e1e5ed] pt-3 dark:border-border")}>
        <div className="flex justify-between gap-3"><dt>Trả lời đúng</dt><dd>{correct}</dd></div>
        <div className="flex justify-between gap-3"><dt>Trả lời sai</dt><dd>{wrong}</dd></div>
        <div className="flex justify-between gap-3"><dt>Chưa trả lời</dt><dd>{unanswered}</dd></div>
      </dl>
    </aside>
  );
}
