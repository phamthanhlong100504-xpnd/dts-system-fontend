import type { Metadata } from "next";
import { Suspense } from "react";
import { LearningWorkspace } from "@/features/learning-intelligence/workspace/learning-workspace";

export const metadata: Metadata = { title: "Trung tâm học tập AI" };

export default function LearningWorkspacePage() {
  return (
    <Suspense fallback={<p role="status" className="font-dts mx-auto max-w-[1240px] px-6 py-8 text-[14.5px]">Đang tải trung tâm học tập…</p>}>
      <LearningWorkspace />
    </Suspense>
  );
}
