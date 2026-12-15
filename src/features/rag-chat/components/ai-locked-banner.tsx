"use client";

import type { RAGQuotaResponse } from "../types";

function formatLockExpiry(iso?: string | null): string {
  if (!iso) return "";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "";
  return parsed.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function AiLockedBanner({
  quota,
  compact = false,
}: {
  quota?: RAGQuotaResponse;
  compact?: boolean;
}) {
  if (!quota?.aiLocked) return null;

  const untilText = quota.aiLockPermanent
    ? "vĩnh viễn"
    : quota.aiLockExpiresAt
      ? `đến ${formatLockExpiry(quota.aiLockExpiresAt)}`
      : "tạm thời";

  return (
    <div
      className={
        compact
          ? "mb-2 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] text-rose-800"
          : "mb-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800"
      }
    >
      <p className="font-semibold">
        Quyền sử dụng Trợ lý AI của bạn đang bị khóa ({untilText}).
      </p>
      {quota.aiLockReason && (
        <p className="mt-0.5 text-rose-700">Lý do: {quota.aiLockReason}</p>
      )}
    </div>
  );
}
