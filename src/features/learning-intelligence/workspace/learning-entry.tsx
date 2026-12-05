import Link from "next/link";
import { ArrowRight, CalendarDays, ChartNoAxesColumn, ClipboardList } from "lucide-react";
import { cn } from "@/lib/utils";
import { recommendationHref } from "../recommendations/recommendation-navigation";
import { learningWorkspaceHref } from "./learning-navigation";
import { learningAccent, learningPanel, learningTab, learningTabActive, learningType } from "./learning-presentation";
import type { LearningDomain } from "./workspace-scope";

const cards = [
  { label: "Hồ sơ năng lực", detail: "Theo dõi kỹ năng qua từng bài luyện.", action: "Xem hồ sơ năng lực", section: "profile", icon: ChartNoAxesColumn },
  { label: "Bài luyện đề xuất", detail: "Xem bài luyện phù hợp khi có đề xuất.", action: "Xem bài luyện", section: "overview", icon: ClipboardList },
  { label: "Kế hoạch hôm nay", detail: "Xem mục tiêu và các hoạt động học của bạn.", action: "Xem kế hoạch", section: "plan", icon: CalendarDays },
] as const;

export type LearningEntrySummary = Partial<Record<(typeof cards)[number]["section"], {
  label?: string;
  title: string;
  detail: string;
}>>;

const cardText = "text-[14.5px] font-medium leading-5";

export function LearningEntry({ domain, resume, summary }: {
  domain: LearningDomain;
  resume?: React.ReactNode;
  summary?: LearningEntrySummary;
}) {
  const simulation = domain === "simulation";

  return (
    <section aria-label="Học tập cá nhân hóa" className={cn(learningPanel, "mt-[1cm] flex flex-col gap-[0.6cm] pb-[calc(1cm_-_1px)] sm:pb-[calc(1cm_-_1px)]")}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:gap-x-4">
        <div className="flex min-w-0 flex-col gap-[0.6cm]">
          <p className={cn(learningType.label, "font-bold leading-none")}>HỌC TẬP CÁ NHÂN HOÁ</p>
          <h2 className="text-[19px] font-bold leading-[1.1] text-[#101828] dark:text-foreground">
            {simulation ? "Ôn luyện mô phỏng cùng AI" : "Ôn luyện lý thuyết cùng AI"}
          </h2>
          <p className="text-[14.5px] font-medium leading-tight text-[#344054] dark:text-muted-foreground">
            {simulation
              ? "Bài luyện dựa trên kỹ năng nhận diện nguy hiểm và mục tiêu học tập của bạn."
              : "Bài luyện phù hợp với năng lực và mục tiêu học tập của bạn."}
          </p>
        </div>
        <Link href={learningWorkspaceHref(domain)}
          className={cn(learningTab, learningTabActive, "hover:bg-[#064fc4]")}>
          Học cùng AI <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </div>

      {resume}

      <div className="grid gap-[0.6cm] md:grid-cols-3">
        {cards.map(({ label, detail, action, section, icon: Icon }) => {
          const href = section === "overview" ? recommendationHref(domain) : learningWorkspaceHref(domain, section);
          const content = summary?.[section];

          return (
            <Link key={section} href={href}
              className="flex min-w-0 cursor-pointer flex-col gap-2 rounded-[11px] border border-[#dce2ee] bg-[#edf0f6]/65 p-3.5 no-underline transition-colors hover:border-[#c6d2e7] hover:bg-[#e8edf6]/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0758d9] sm:p-4 dark:border-border dark:bg-muted/25 dark:hover:bg-muted/40">
              <h3 className={cn(learningType.itemTitle, "flex items-center gap-[0.5cm]")}>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-[#e9edff] text-[#0758d9]">
                  <Icon className="size-[20px]" aria-hidden="true" />
                </span>
                {content?.label ?? label}
              </h3>
              <div className="grid gap-2">
                {content && <p className={cn(learningType.itemTitle, "break-words")}>{content.title}</p>}
                <p className={cn(cardText, "break-words ps-[0.5cm] text-[#344054] dark:text-muted-foreground")}>{content?.detail ?? detail}</p>
              </div>
              <span className={cn(learningAccent, cardText, "mt-auto self-center inline-flex items-center gap-1.5 pt-[calc(0.8cm_-_0.5rem)] text-center")}>
                {action} <ArrowRight className="size-[14.5px] shrink-0" aria-hidden="true" />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
