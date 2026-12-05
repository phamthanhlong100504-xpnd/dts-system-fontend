import type { Metadata } from "next";
import { Suspense } from "react";
import { LearningWorkspace } from "@/features/learning-intelligence/workspace/learning-workspace";

export const metadata: Metadata = { title: "Chi tiết kỹ năng" };

export default async function SkillDetailPage({ params }: { params: Promise<{ skillId: string }> }) {
  const { skillId } = await params;
  return (
    <Suspense fallback={<p role="status" className="font-dts mx-auto max-w-[1240px] px-6 py-8 text-sm">Đang tải kỹ năng…</p>}>
      <LearningWorkspace profileRoute={{ skillId }} />
    </Suspense>
  );
}
