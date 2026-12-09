"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { RequireAuth } from "@/components/require-auth";
import { useLicenseByCode } from "@/features/license/use-license";
import { BookmarkedQuestionsContent } from "@/features/practice/components/bookmarks/bookmarked-questions-content";
import {
  useLicenseHasHydrated,
  useLicenseStore,
} from "@/stores/license-store";

export default function BookmarkedQuestionsPage() {
  return (
    <RequireAuth>
      <BookmarkedQuestionsPageBody />
    </RequireAuth>
  );
}

function BookmarkedQuestionsPageBody() {
  const router = useRouter();
  const hydrated = useLicenseHasHydrated();
  const selectedLicense = useLicenseStore((state) => state.selectedLicense);
  const { license, isLoading, isError, isCatalogReady, refetch } =
    useLicenseByCode(selectedLicense);

  useEffect(() => {
    if (hydrated && !selectedLicense) {
      router.replace("/");
    }
  }, [hydrated, selectedLicense, router]);

  if (!hydrated || !selectedLicense || isLoading || !isCatalogReady) {
    return (
      <main className="min-h-[calc(100vh-64px)] bg-[#f7f6fb] px-6 py-10">
        <div className="mx-auto max-w-[1040px] space-y-4">
          <div className="h-8 w-56 animate-pulse rounded bg-[#e9edf5]" />
          <div className="h-40 animate-pulse rounded-[18px] bg-white" />
        </div>
      </main>
    );
  }

  if (isError || !license) {
    return (
      <main className="font-dts flex min-h-[calc(100vh-64px)] items-center justify-center bg-[#f7f6fb] px-6">
        <div className="max-w-md text-center">
          <h1 className="text-[20px] font-bold text-[#101828]">
            Không thể tải danh mục GPLX
          </h1>
          <p className="mt-2 text-[14.5px] font-medium text-[#475467]">
            Vui lòng thử lại để tải danh sách câu đã đánh dấu.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-5 inline-flex h-10 items-center justify-center rounded-[10px] bg-[#0758d9] px-5 text-[13.5px] font-semibold text-white"
          >
            Thử lại
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-[calc(100vh-64px)] bg-[#f7f6fb]">
      <BookmarkedQuestionsContent
        licenseClass={license.code}
        onStartReview={() => router.push("/practice/bookmarks/review")}
      />
    </main>
  );
}
