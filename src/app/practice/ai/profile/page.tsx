import type { Metadata } from "next";
import { Suspense } from "react";
import { LearningWorkspace } from "@/features/learning-intelligence/workspace/learning-workspace";

export const metadata: Metadata = { title: "Hồ sơ năng lực" };

export default function LearningProfilePage() {
  return (
    <Suspense fallback={<p role="status" className="font-dts mx-auto max-w-[1240px] px-6 py-8 text-sm">Đang tải hồ sơ…</p>}>
      <LearningWorkspace profileRoute={{}} />
    </Suspense>
  );
}
