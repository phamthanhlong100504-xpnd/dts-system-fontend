import type { Metadata } from "next";
import { RequireAuth } from "@/components/require-auth";
import { LiveLearningExecution } from "@/features/learning-intelligence/execution/live-learning-execution";

export const metadata: Metadata = { title: "Kết quả bài luyện AI" };

export default async function LearningExecutionResultPage({ params, searchParams }: {
  params: Promise<{ executionId: string }>;
  searchParams: Promise<{ domain?: string | string[] }>;
}) {
  const [{ executionId }, { domain }] = await Promise.all([params, searchParams]);
  return (
    <RequireAuth>
      <LiveLearningExecution executionId={executionId} domain={domain === "simulation" ? "simulation" : "theory"} result />
    </RequireAuth>
  );
}
