"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { QuestionImage } from "@/components/ui/question-image";
import { AnswerOption, type AnswerOptionState } from "@/features/practice/components/question-session/answer-option";
import { ExplanationPanel } from "@/features/practice/components/question-session/explanation-panel";
import { cn } from "@/lib/utils";
import { workspaceCard, learningType } from "../workspace/learning-presentation";
import { theoryResultTotals, type TheoryOutcome, type TheoryPracticeResult, type TheoryResultQuestion } from "./practice-result";

const outcomes = [
  { id: "correct", label: "Đúng", bar: "bg-[#0758d9]", text: "text-[#0758d9] dark:text-[#a3c7ff]" },
  { id: "wrong", label: "Sai", bar: "bg-[#ce635e]", text: "text-[#a43835] dark:text-[#ffa6a2]" },
  { id: "unanswered", label: "Chưa trả lời", bar: "bg-[#bec6d5] dark:bg-[#68738a]", text: "text-muted-foreground" },
] as const;
const filters = [{ id: "all", label: "Tất cả" }, ...outcomes] as const;

type Counts = ReturnType<typeof theoryResultTotals>;
function Distribution({ counts }: { counts: Counts }) {
  return (
    <div role="img" aria-label={outcomes.map(({ id, label }) => `${label} ${counts[id]}`).join(", ")}
      className="flex h-1.5 overflow-hidden rounded-full bg-muted">
      {counts.total > 0 && outcomes.map(({ id, bar }) => (
        <span key={id} className={bar} style={{ width: `${100 * counts[id] / counts.total}%` }} />
      ))}
    </div>
  );
}

export function TheoryResultSummary({ result }: { result: TheoryPracticeResult }) {
  const counts = theoryResultTotals(result.questions);
  const percent = counts.total ? Math.round(100 * counts.correct / counts.total) : 0;
  return (
    <div className="space-y-3">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div><dt className={learningType.body}>Tổng số câu</dt><dd className={learningType.sectionTitle}>{counts.total}</dd></div>
        {outcomes.map(({ id, label, text }) => (
          <div key={id}><dt className={learningType.body}>{label}</dt><dd className={cn("text-lg font-semibold", text)}>{counts[id]}</dd></div>
        ))}
      </dl>
      <Distribution counts={counts} />
      <p className={learningType.body}>{percent}% đúng trên tổng số câu</p>
    </div>
  );
}

function optionState(question: TheoryResultQuestion, id: string): AnswerOptionState {
  if (question.correctId === id) return "correct";
  if (question.selectedId === id) return question.outcome === "wrong" ? "wrong" : "selected";
  return "neutral";
}

export function TheoryResultReview({ result }: { result: TheoryPracticeResult }) {
  const [filter, setFilter] = useState<TheoryOutcome | "all">("all");
  const counts = theoryResultTotals(result.questions);
  const byId = new Map(result.questions.map((question) => [question.id, question]));
  const skills = result.skills?.flatMap((skill) => {
    const questions = [...new Set(skill.questionIds)].flatMap((id) => {
      const question = byId.get(id);
      return question ? [question] : [];
    });
    return questions.length ? [{ ...skill, counts: theoryResultTotals(questions) }] : [];
  });
  const rows = result.questions.map((question, index) => ({ question, number: index + 1 }))
    .filter(({ question }) => filter === "all" || question.outcome === filter);

  return (
    <>
      {skills && skills.length > 0 && (
        <section className={cn(workspaceCard, "space-y-3")}>
          <h2 className={learningType.sectionTitle}>Kỹ năng trong bài luyện</h2>
          <ul className="divide-y divide-border">
            {skills.map(({ id, title, counts }) => (
              <li key={id} className="grid items-center gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(8rem,30%)]">
                <div>
                  <p className={learningType.itemTitle}>{title}</p>
                  <p className={learningType.body}>{counts.correct} đúng · {counts.wrong} sai · {counts.unanswered} chưa trả lời</p>
                </div>
                <Distribution counts={counts} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className={cn(workspaceCard, "space-y-3")}>
        <h2 className={learningType.sectionTitle}>Xem lại câu hỏi</h2>
        <div role="group" aria-label="Lọc câu hỏi" className="flex flex-wrap gap-1.5 border-b border-border">
          {filters.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={id === filter} onClick={() => setFilter(id)}
              className={cn("min-h-10 border-b-2 px-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-[#0758d9]",
                id === filter ? "border-[#0758d9] text-[#0758d9] dark:text-[#a3c7ff]" : "border-transparent text-muted-foreground")}>
              {label} ({id === "all" ? counts.total : counts[id]})
            </button>
          ))}
        </div>
        {rows.length === 0 && <p className={learningType.body}>Không có câu hỏi trong mục này.</p>}
        <div className="divide-y divide-border">
          {rows.map(({ question, number }) => {
            const status = outcomes.find(({ id }) => id === question.outcome)!;
            return (
              <details key={question.id} className="group">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-3 rounded-md py-3 focus-visible:outline-2 focus-visible:outline-[#0758d9] [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 space-y-1">
                    <span className={cn(learningType.label, "block", status.text)}>Câu {number} · {status.label}{question.critical ? " · Câu điểm liệt" : ""}</span>
                    <span className={cn(learningType.itemTitle, "block break-words")}>{question.text}</span>
                  </span>
                  <ChevronDown aria-hidden="true" className="mt-1 size-4 shrink-0 text-muted-foreground group-open:rotate-180" />
                </summary>
                <div className="space-y-2 rounded-xl border border-border bg-muted/25 p-3 sm:p-4">
                  {question.image && <QuestionImage src={question.image} alt="" className="mb-3" />}
                  {question.options.map(({ id, label, text }) => (
                    <AnswerOption key={id} label={label} text={text} state={optionState(question, id)} disabled
                      selectedLabel={id === question.selectedId ? "Bạn đã chọn" : undefined} />
                  ))}
                  {question.explanation && (
                    <ExplanationPanel isCorrect={question.outcome === "correct"} explanation={question.explanation}
                      showStatusSummary={false} showAnswerSummary={false} />
                  )}
                </div>
              </details>
            );
          })}
        </div>
      </section>
    </>
  );
}
