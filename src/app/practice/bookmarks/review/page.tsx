"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { RequireAuth } from "@/components/require-auth";
import { BookmarkedReviewSessionContent } from "@/features/practice/components/bookmarks/bookmarked-review-session-content";
import {
  useLicenseHasHydrated,
  useLicenseStore,
} from "@/stores/license-store";

export default function BookmarkedQuestionsReviewPage() {
  return (
    <RequireAuth>
      <BookmarkedReviewBody />
    </RequireAuth>
  );
}

function BookmarkedReviewBody() {
  const router = useRouter();
  const hydrated = useLicenseHasHydrated();
  const selectedLicense = useLicenseStore((state) => state.selectedLicense);

  useEffect(() => {
    if (hydrated && !selectedLicense) {
      router.replace("/");
    }
  }, [hydrated, selectedLicense, router]);

  if (!hydrated || !selectedLicense) {
    return null;
  }

  return (
    <main className="min-h-[calc(100vh-64px)] bg-[#f7f6fb]">
      <BookmarkedReviewSessionContent licenseClass={selectedLicense} />
    </main>
  );
}
