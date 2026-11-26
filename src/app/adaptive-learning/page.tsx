"use client";

import { RequireAuth } from "@/components/require-auth";
import { AdaptiveDashboard } from "@/features/learning-intelligence/components/adaptive-dashboard";

export default function AdaptiveLearningPage() {
  return (
    <RequireAuth>
      <main className="min-h-[calc(100vh-122px)] bg-[#f7f6fb] text-[#101828]">
        <AdaptiveDashboard />
      </main>
    </RequireAuth>
  );
}
