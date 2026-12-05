import type { Metadata } from "next";
import { Suspense } from "react";
import { LearningWorkspace } from "@/features/learning-intelligence/workspace/learning-workspace";

export const metadata: Metadata = { title: "Bài luyện đề xuất" };

export default async function PracticeProposalPage({ params }: { params: Promise<{ proposalId: string }> }) {
  const { proposalId } = await params;
  return (
    <Suspense fallback={<p role="status" className="font-dts mx-auto max-w-[1240px] px-6 py-8 text-sm">Đang tải bài luyện đề xuất…</p>}>
      <LearningWorkspace recommendationRoute={{ proposalId }} />
    </Suspense>
  );
}
