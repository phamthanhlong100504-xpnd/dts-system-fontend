"use client";

import { Suspense } from "react";
import { RequireAuth } from "@/components/require-auth";
import { AdaptivePracticeSession } from "@/features/learning-intelligence/components/adaptive-practice-session";

export default function AdaptivePracticePage() {
  return (
    <RequireAuth>
      <main className="min-h-[calc(100vh-122px)] bg-[#f7f6fb] text-[#101828]">
        <Suspense fallback={null}>
          <AdaptivePracticeSession />
        </Suspense>
      </main>
    </RequireAuth>
  );
}
