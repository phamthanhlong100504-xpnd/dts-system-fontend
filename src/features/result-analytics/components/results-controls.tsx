import type { ReactNode } from "react";

export const resultsContainer = "font-dts mx-auto w-full max-w-[1320px] px-6 pt-8";
export const resultsHeadingRow = "flex flex-wrap items-center justify-between gap-5";
export const resultsHeading = "text-[28px] font-bold tracking-tight text-[#0f172a]";
export const resultsDescription = "mt-2 text-[15.5px] text-[#1f2937]";

export const resultsControlRow = "flex min-w-0 flex-wrap items-center gap-x-[0.5cm] gap-y-3";
export const resultsSegmentGroup = "inline-flex max-w-full flex-wrap gap-1 rounded-xl bg-[#eef1fb] p-1";
export const resultsSegmentButton = "cursor-pointer rounded-lg px-3 py-2 text-[14.5px] font-semibold text-[#344055] hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-[#0758d9] aria-pressed:bg-white aria-pressed:text-[#0758d9] aria-pressed:shadow-sm";

export function ResultsHeaderFallback({ children }: { children?: ReactNode }) {
  return children ? <div className="mb-4">{children}</div> : null;
}
