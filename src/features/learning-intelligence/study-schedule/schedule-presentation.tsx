"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { learningStyles as simulationStyles } from "@/features/simulations/components/learning-ui";
import { learningAccent, workspaceMeta, workspaceTextAction } from "../workspace/learning-presentation";
import type { LearningDomain } from "../workspace/workspace-scope";

export const studyDomainLabels = { theory: "Lý thuyết", simulation: "Mô phỏng" } as const;
export const studyActionClass = simulationStyles.primary;
export type ScheduleFilter = LearningDomain | "all";

export function ScheduleDomainFilter({ value, onChange, counts }: {
  value: ScheduleFilter;
  onChange: (value: ScheduleFilter) => void;
  counts?: Record<ScheduleFilter, number>;
}) {
  return (
    <div role="group" aria-label="Lọc nội dung học" className="flex flex-wrap gap-1">
      {(["all", "theory", "simulation"] as const).map((entry) => (
        <button key={entry} type="button" aria-pressed={entry === value} onClick={() => onChange(entry)}
          className={cn(workspaceMeta, "min-h-9 rounded-lg px-2.5 py-1.5 hover:bg-muted focus-visible:outline-2 focus-visible:outline-[#0758d9]",
            entry === value && [learningAccent, "bg-[#eef2ff] font-semibold dark:bg-muted"])}>
          {entry === "all" ? "Tất cả" : studyDomainLabels[entry]}{counts && ` (${counts[entry]})`}
        </button>
      ))}
    </div>
  );
}

export function ScheduleActionLink({ href, children, primary }: { href: string; children: React.ReactNode; primary?: boolean }) {
  return (
    <Link href={href} className={cn(primary ? studyActionClass : workspaceTextAction, "no-underline")}>
      {children} <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
    </Link>
  );
}

export function scheduleDomainCounts(items: readonly { domain: LearningDomain }[]): Record<ScheduleFilter, number> {
  const theory = items.filter(({ domain }) => domain === "theory").length;
  return { all: items.length, theory, simulation: items.length - theory };
}
