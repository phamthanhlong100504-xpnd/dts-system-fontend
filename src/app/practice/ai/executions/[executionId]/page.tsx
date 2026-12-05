import type { Metadata } from "next";
import { RequireAuth } from "@/components/require-auth";
import { LiveLearningExecution } from "@/features/learning-intelligence/execution/live-learning-execution";

export async function generateMetadata({ searchParams }: {
  searchParams: Promise<{ domain?: string | string[] }>;
}): Promise<Metadata> {
  const { domain } = await searchParams;
  return { title: domain === "simulation" ? "Luyện mô phỏng cá nhân hóa" : "Luyện lý thuyết cá nhân hóa" };
}

export default async function LearningExecutionPage({ params, searchParams }: {
  params: Promise<{ executionId: string }>;
  searchParams: Promise<{ domain?: string | string[] }>;
}) {
  const [{ executionId }, { domain }] = await Promise.all([params, searchParams]);
  return (
    <RequireAuth>
      <LiveLearningExecution executionId={executionId} domain={domain === "simulation" ? "simulation" : "theory"} />
    </RequireAuth>
  );
}
