"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  Ban,
  Bot,
  Calendar,
  Gift,
  Lock,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Unlock,
  Users,
} from "lucide-react";
import { RequireAdmin } from "@/components/require-admin";
import { AdminPageHeader } from "@/features/admin/foundation/components/admin-page-header";
import { useUsers } from "@/features/admin/use-admin";
import {
  fetchAdminDailyAiUsage,
  grantAdminBonusQueries,
  lockAdminUserAi,
  unlockAdminUserAi,
} from "@/features/admin/ai-usage/ai-usage-service";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type UsageFilterStatus = "all" | "active" | "warning" | "exhausted" | "extended" | "locked";
type UsageSortOption = "queries_desc" | "queries_asc" | "tokens_desc" | "bonus_desc";

interface MergedAiUsageRow {
  userId: string;
  fullName: string;
  username: string;
  email: string;
  accountStatus?: string;
  isUnlisted: boolean;
  queryCount: number;
  baseDailyLimit: number;
  bonusQueries: number;
  effectiveDailyLimit: number;
  remainingQueries: number;
  totalTokensConsumed: number;
  bonusNote: string | null;
  lastRequestedAt: string | null;
  aiLocked: boolean;
  aiLockPermanent: boolean;
  aiLockExpiresAt: string | null;
  aiLockReason: string | null;
}

const BONUS_PRESETS = [10, 20, 30, 50] as const;
const LOCK_DAY_PRESETS = [1, 7, 30] as const;
const TOKENS_PER_BONUS_QUERY = 1500;

function getLocalTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "U";
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatDateTimeVi(iso: string | null): string {
  if (!iso) return "Chưa hỏi";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "—";
  return parsed.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
  });
}

function formatDisplayDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function AdminAiUsageContent() {
  const queryClient = useQueryClient();
  const todayIso = useMemo(() => getLocalTodayIso(), []);

  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<UsageFilterStatus>("all");
  const [sortBy, setSortBy] = useState<UsageSortOption>("queries_desc");

  const [grantTarget, setGrantTarget] = useState<MergedAiUsageRow | null>(null);
  const [bonusAmount, setBonusAmount] = useState<string>("20");
  const [bonusReason, setBonusReason] = useState<string>("");

  const [lockTarget, setLockTarget] = useState<MergedAiUsageRow | null>(null);
  const [lockMode, setLockMode] = useState<"temporary" | "permanent">("temporary");
  const [lockDays, setLockDays] = useState<string>("1");
  const [lockReason, setLockReason] = useState<string>("");

  const usageQuery = useQuery({
    queryKey: ["admin", "ai-usage", selectedDate],
    queryFn: () => fetchAdminDailyAiUsage(selectedDate),
  });

  const usersQuery = useUsers({ page: 0, size: 200 });

  const grantMutation = useMutation({
    mutationFn: ({
      userId,
      addQueries,
      reason,
    }: {
      userId: string;
      addQueries: number;
      reason?: string;
    }) =>
      grantAdminBonusQueries(userId, {
        date: selectedDate,
        addQueries,
        reason,
      }),
    onSuccess: (updated, variables) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "ai-usage", selectedDate] });
      queryClient.invalidateQueries({ queryKey: ["rag-chat", "quota"] });
      toast.success(
        `Đã gia hạn thêm +${variables.addQueries} lượt (hạn mức mới: ${updated.effectiveDailyLimit} lượt/ngày).`
      );
      setGrantTarget(null);
      setBonusAmount("20");
      setBonusReason("");
    },
    onError: (error) => {
      toast.error(
        error instanceof Error
          ? error.message
          : "Không thể gia hạn lượt hỏi AI. Vui lòng thử lại."
      );
    },
  });

  const lockMutation = useMutation({
    mutationFn: ({
      userId,
      durationDays,
      permanent,
      reason,
    }: {
      userId: string;
      durationDays?: number;
      permanent: boolean;
      reason?: string;
    }) => lockAdminUserAi(userId, { durationDays, permanent, reason }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "ai-usage", selectedDate] });
      queryClient.invalidateQueries({ queryKey: ["rag-chat", "quota"] });
      toast.success(
        res.aiLockPermanent
          ? "Đã khóa vĩnh viễn quyền sử dụng Trợ lý AI."
          : `Đã khóa quyền sử dụng AI đến ${formatDateTimeVi(res.aiLockExpiresAt ?? null)}.`
      );
      setLockTarget(null);
      setLockMode("temporary");
      setLockDays("1");
      setLockReason("");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Không thể khóa quyền sử dụng AI.");
    },
  });

  const unlockMutation = useMutation({
    mutationFn: (userId: string) => unlockAdminUserAi(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "ai-usage", selectedDate] });
      queryClient.invalidateQueries({ queryKey: ["rag-chat", "quota"] });
      toast.success("Đã mở khóa quyền sử dụng Trợ lý AI.");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Không thể mở khóa quyền sử dụng AI.");
    },
  });

  const baseDailyLimit = usageQuery.data?.baseDailyLimit ?? 30;

  const mergedRows = useMemo<MergedAiUsageRow[]>(() => {
    const rowMap = new Map<string, MergedAiUsageRow>();

    for (const user of usersQuery.data?.content ?? []) {
      if (!user.id) continue;
      rowMap.set(user.id, {
        userId: user.id,
        fullName: user.fullName?.trim() || user.username?.trim() || "Người dùng",
        username: user.username?.trim() || "",
        email: user.email?.trim() || "",
        accountStatus: user.status,
        isUnlisted: false,
        queryCount: 0,
        baseDailyLimit,
        bonusQueries: 0,
        effectiveDailyLimit: baseDailyLimit,
        remainingQueries: baseDailyLimit,
        totalTokensConsumed: 0,
        bonusNote: null,
        lastRequestedAt: null,
        aiLocked: false,
        aiLockPermanent: false,
        aiLockExpiresAt: null,
        aiLockReason: null,
      });
    }

    for (const item of usageQuery.data?.items ?? []) {
      const existing = rowMap.get(item.userId);
      if (existing) {
        rowMap.set(item.userId, {
          ...existing,
          queryCount: item.queryCount,
          baseDailyLimit: item.baseDailyLimit,
          bonusQueries: item.bonusQueries,
          effectiveDailyLimit: item.effectiveDailyLimit,
          remainingQueries: item.remainingQueries,
          totalTokensConsumed: item.totalTokensConsumed,
          bonusNote: item.bonusNote ?? null,
          lastRequestedAt: item.lastRequestedAt ?? null,
          aiLocked: Boolean(item.aiLocked),
          aiLockPermanent: Boolean(item.aiLockPermanent),
          aiLockExpiresAt: item.aiLockExpiresAt ?? null,
          aiLockReason: item.aiLockReason ?? null,
        });
      } else {
        rowMap.set(item.userId, {
          userId: item.userId,
          fullName: "Tài khoản ngoài danh sách",
          username: "",
          email: item.userId,
          isUnlisted: true,
          queryCount: item.queryCount,
          baseDailyLimit: item.baseDailyLimit,
          bonusQueries: item.bonusQueries,
          effectiveDailyLimit: item.effectiveDailyLimit,
          remainingQueries: item.remainingQueries,
          totalTokensConsumed: item.totalTokensConsumed,
          bonusNote: item.bonusNote ?? null,
          lastRequestedAt: item.lastRequestedAt ?? null,
          aiLocked: Boolean(item.aiLocked),
          aiLockPermanent: Boolean(item.aiLockPermanent),
          aiLockExpiresAt: item.aiLockExpiresAt ?? null,
          aiLockReason: item.aiLockReason ?? null,
        });
      }
    }

    return Array.from(rowMap.values());
  }, [usersQuery.data?.content, usageQuery.data?.items, baseDailyLimit]);

  const kpis = useMemo(() => {
    let totalQueries = 0;
    let activeUsers = 0;
    let warningOrExhausted = 0;
    let totalBonusQueries = 0;
    let extendedUsers = 0;

    for (const row of mergedRows) {
      totalQueries += row.queryCount;
      if (row.queryCount > 0) activeUsers += 1;
      const ratio =
        row.effectiveDailyLimit > 0 ? row.queryCount / row.effectiveDailyLimit : 0;
      if (ratio >= 0.8 && row.queryCount > 0) warningOrExhausted += 1;
      if (row.bonusQueries > 0) {
        totalBonusQueries += row.bonusQueries;
        extendedUsers += 1;
      }
    }

    return {
      totalQueries,
      activeUsers,
      totalUsers: mergedRows.length,
      warningOrExhausted,
      totalBonusQueries,
      extendedUsers,
    };
  }, [mergedRows]);

  const filteredRows = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();

    const matched = mergedRows.filter((row) => {
      if (keyword) {
        const haystack = [
          row.fullName,
          row.username,
          row.email,
          row.userId,
          row.bonusNote ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(keyword)) return false;
      }

      const ratio =
        row.effectiveDailyLimit > 0 ? row.queryCount / row.effectiveDailyLimit : 0;

      switch (statusFilter) {
        case "active":
          return row.queryCount > 0;
        case "warning":
          return row.queryCount > 0 && ratio >= 0.8 && row.remainingQueries > 0;
        case "exhausted":
          return row.effectiveDailyLimit > 0 && row.remainingQueries === 0;
        case "extended":
          return row.bonusQueries > 0;
        case "locked":
          return row.aiLocked;
        case "all":
        default:
          return true;
      }
    });

    return [...matched].sort((a, b) => {
      switch (sortBy) {
        case "queries_asc":
          return a.queryCount - b.queryCount || a.fullName.localeCompare(b.fullName, "vi");
        case "tokens_desc":
          return (
            b.totalTokensConsumed - a.totalTokensConsumed || b.queryCount - a.queryCount
          );
        case "bonus_desc":
          return b.bonusQueries - a.bonusQueries || b.queryCount - a.queryCount;
        case "queries_desc":
        default:
          return (
            b.queryCount - a.queryCount ||
            b.bonusQueries - a.bonusQueries ||
            a.fullName.localeCompare(b.fullName, "vi")
          );
      }
    });
  }, [mergedRows, searchTerm, statusFilter, sortBy]);

  const parsedBonusAmount = Number.parseInt(bonusAmount, 10);
  const isBonusValid =
    Number.isInteger(parsedBonusAmount) &&
    parsedBonusAmount >= 1 &&
    parsedBonusAmount <= 500;

  const parsedLockDays = Number.parseInt(lockDays, 10);
  const isLockValid =
    lockMode === "permanent" ||
    (Number.isInteger(parsedLockDays) && parsedLockDays >= 1 && parsedLockDays <= 3650);

  const openGrantDialog = (row: MergedAiUsageRow) => {
    setGrantTarget(row);
    setBonusAmount("20");
    setBonusReason(row.bonusNote ?? "");
  };

  const openLockDialog = (row: MergedAiUsageRow) => {
    setLockTarget(row);
    setLockMode("temporary");
    setLockDays("1");
    setLockReason(row.aiLockReason ?? "");
  };

  const handleGrantSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!grantTarget || !isBonusValid) return;
    grantMutation.mutate({
      userId: grantTarget.userId,
      addQueries: parsedBonusAmount,
      reason: bonusReason,
    });
  };

  const handleLockSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!lockTarget || !isLockValid) return;
    lockMutation.mutate({
      userId: lockTarget.userId,
      durationDays: lockMode === "temporary" ? parsedLockDays : undefined,
      permanent: lockMode === "permanent",
      reason: lockReason,
    });
  };

  const handleRefresh = () => {
    usageQuery.refetch();
    usersQuery.refetch();
  };

  const isLoading = usageQuery.isLoading && !usageQuery.data;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Quản lý AI người dùng"
        description="Theo dõi số lượt hỏi Trợ lý AI theo ngày, lọc học viên sắp hết hạn mức và cấp thêm lượt gia hạn linh hoạt."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground" />
              <Input
                type="date"
                aria-label="Chọn ngày thống kê"
                value={selectedDate}
                max={todayIso}
                onChange={(e) => setSelectedDate(e.target.value || todayIso)}
                className="w-[168px] pl-9"
              />
            </div>
            {selectedDate !== todayIso && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setSelectedDate(todayIso)}
              >
                Hôm nay
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRefresh}
              disabled={usageQuery.isFetching || usersQuery.isFetching}
              className="gap-1.5"
            >
              <RefreshCw
                className={cn(
                  "h-4 w-4",
                  (usageQuery.isFetching || usersQuery.isFetching) && "animate-spin"
                )}
              />
              Làm mới
            </Button>
          </div>
        }
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Tổng lượt hỏi ({formatDisplayDate(selectedDate)})
            </span>
            <MessageSquare className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-foreground">
              {kpis.totalQueries.toLocaleString("vi-VN")}
            </span>
            <span className="text-xs text-muted-foreground">
              hạn mức gốc {baseDailyLimit}/người
            </span>
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Người dùng AI trong ngày
            </span>
            <Users className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-foreground">
              {kpis.activeUsers}
            </span>
            <span className="text-xs text-muted-foreground">
              / {kpis.totalUsers} tài khoản
            </span>
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Sắp / đã hết lượt (≥ 80%)
            </span>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-foreground">
              {kpis.warningOrExhausted}
            </span>
            <span className="text-xs text-muted-foreground">người dùng</span>
          </div>
        </div>

        <div className="rounded-2xl border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between text-muted-foreground">
            <span className="text-xs font-semibold uppercase tracking-wide">
              Lượt đã gia hạn
            </span>
            <Gift className="h-4 w-4 text-indigo-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-foreground">
              +{kpis.totalBonusQueries.toLocaleString("vi-VN")}
            </span>
            <span className="text-xs text-muted-foreground">
              cho {kpis.extendedUsers} người
            </span>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Tìm theo họ tên, email, username hoặc mã người dùng..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={statusFilter}
            onValueChange={(value) => setStatusFilter(value as UsageFilterStatus)}
          >
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Trạng thái hạn mức" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tất cả người dùng</SelectItem>
              <SelectItem value="active">Đã hỏi (&gt; 0 lượt)</SelectItem>
              <SelectItem value="warning">Sắp hết lượt (≥ 80%)</SelectItem>
              <SelectItem value="exhausted">Đã hết lượt (100%)</SelectItem>
              <SelectItem value="extended">Đã gia hạn thêm lượt</SelectItem>
              <SelectItem value="locked">Đang bị khóa AI</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={sortBy}
            onValueChange={(value) => setSortBy(value as UsageSortOption)}
          >
            <SelectTrigger className="w-[210px]">
              <SelectValue placeholder="Sắp xếp theo" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="queries_desc">Lượt hỏi: nhiều → ít</SelectItem>
              <SelectItem value="queries_asc">Lượt hỏi: ít → nhiều</SelectItem>
              <SelectItem value="tokens_desc">Token tiêu thụ: nhiều → ít</SelectItem>
              <SelectItem value="bonus_desc">Gia hạn thêm: nhiều → ít</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Error banner */}
      {usageQuery.isError && (
        <div className="flex items-center justify-between gap-4 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <span>
            {usageQuery.error instanceof Error
              ? usageQuery.error.message
              : "Không thể tải thống kê sử dụng AI từ máy chủ."}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => usageQuery.refetch()}
          >
            Thử lại
          </Button>
        </div>
      )}

      {/* Usage Table */}
      <div className="overflow-hidden rounded-2xl border bg-card shadow-xs">
        <div className="flex items-center justify-between border-b px-5 py-3.5 text-sm">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <Bot className="h-4 w-4 text-primary" />
            <span>
              Danh sách sử dụng AI ngày {formatDisplayDate(selectedDate)}
            </span>
          </div>
          <span className="text-xs text-muted-foreground">
            Hiển thị {filteredRows.length} / {mergedRows.length} người dùng
          </span>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-[230px]">Người dùng</TableHead>
                <TableHead className="min-w-[220px]">Lượt hỏi trong ngày</TableHead>
                <TableHead className="min-w-[170px]">Gia hạn thêm</TableHead>
                <TableHead className="min-w-[130px] text-right">Token tiêu thụ</TableHead>
                <TableHead className="min-w-[135px]">Lần hỏi gần nhất</TableHead>
                <TableHead className="w-[155px] text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                Array.from({ length: 6 }).map((_, idx) => (
                  <TableRow key={idx}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Skeleton className="h-9 w-9 rounded-full" />
                        <div className="space-y-1.5">
                          <Skeleton className="h-4 w-32" />
                          <Skeleton className="h-3 w-44" />
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-5 w-36" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-5 w-24" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="ml-auto h-4 w-16" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="h-4 w-24" />
                    </TableCell>
                    <TableCell>
                      <Skeleton className="ml-auto h-8 w-28" />
                    </TableCell>
                  </TableRow>
                ))
              ) : filteredRows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-12 text-center">
                    <div className="mx-auto flex max-w-sm flex-col items-center gap-2 text-muted-foreground">
                      <Bot className="h-9 w-9 opacity-30" />
                      <p className="text-sm font-medium text-foreground">
                        Không có người dùng nào phù hợp bộ lọc
                      </p>
                      <p className="text-xs">
                        Thử đổi từ khóa tìm kiếm, chọn trạng thái &ldquo;Tất cả người dùng&rdquo; hoặc chuyển sang ngày khác.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filteredRows.map((row) => {
                  const ratio =
                    row.effectiveDailyLimit > 0
                      ? Math.min(100, Math.round((row.queryCount / row.effectiveDailyLimit) * 100))
                      : 0;
                  const isExhausted = row.effectiveDailyLimit > 0 && row.remainingQueries === 0;
                  const isWarning = !isExhausted && ratio >= 80 && row.queryCount > 0;

                  return (
                    <TableRow key={row.userId}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9 border">
                            <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                              {getInitials(row.fullName)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-medium text-foreground">
                                {row.fullName}
                              </span>
                              {row.isUnlisted && (
                                <Badge variant="outline" className="text-[10px]">
                                  UUID
                                </Badge>
                              )}
                              {row.aiLocked && (
                                <Badge variant="destructive" className="h-5 gap-1 px-1.5 text-[10px]">
                                  <Ban className="h-2.5 w-2.5" />
                                  {row.aiLockPermanent
                                    ? "Khóa vĩnh viễn"
                                    : `Khóa đến ${formatDateTimeVi(row.aiLockExpiresAt)}`}
                                </Badge>
                              )}
                            </div>
                            <p className="truncate text-xs text-muted-foreground">
                              {row.email || row.username || row.userId}
                            </p>
                            {row.aiLocked && row.aiLockReason && (
                              <p className="truncate text-[11px] text-destructive" title={row.aiLockReason}>
                                Lý do khóa: {row.aiLockReason}
                              </p>
                            )}
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-foreground">
                              {row.queryCount} / {row.effectiveDailyLimit} lượt
                            </span>
                            {isExhausted ? (
                              <Badge variant="destructive" className="h-5 px-1.5 text-[10px]">
                                Hết lượt
                              </Badge>
                            ) : isWarning ? (
                              <Badge className="h-5 bg-amber-500/15 px-1.5 text-[10px] text-amber-700 hover:bg-amber-500/15">
                                Còn {row.remainingQueries}
                              </Badge>
                            ) : (
                              <span className="text-muted-foreground">
                                Còn {row.remainingQueries}
                              </span>
                            )}
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all",
                                isExhausted
                                  ? "bg-destructive"
                                  : isWarning
                                    ? "bg-amber-500"
                                    : row.queryCount > 0
                                      ? "bg-primary"
                                      : "bg-muted-foreground/20"
                              )}
                              style={{ width: `${ratio}%` }}
                            />
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        {row.bonusQueries > 0 ? (
                          <div className="space-y-1">
                            <Badge className="bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/10">
                              +{row.bonusQueries} lượt
                            </Badge>
                            {row.bonusNote && (
                              <p
                                className="max-w-[180px] truncate text-[11px] text-muted-foreground"
                                title={row.bonusNote}
                              >
                                {row.bonusNote}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>

                      <TableCell className="text-right font-mono text-xs text-foreground">
                        {row.totalTokensConsumed.toLocaleString("vi-VN")}
                      </TableCell>

                      <TableCell className="text-xs text-muted-foreground">
                        {formatDateTimeVi(row.lastRequestedAt)}
                      </TableCell>

                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => openGrantDialog(row)}
                            className="gap-1.5 border-primary/25 text-primary hover:bg-primary/5 hover:text-primary"
                          >
                            <Plus className="h-3.5 w-3.5" />
                            Gia hạn
                          </Button>
                          {row.aiLocked ? (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={unlockMutation.isPending}
                              onClick={() => unlockMutation.mutate(row.userId)}
                              className="gap-1.5 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                            >
                              <Unlock className="h-3.5 w-3.5" />
                              Mở khóa
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => openLockDialog(row)}
                              className="gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/5"
                            >
                              <Lock className="h-3.5 w-3.5" />
                              Khóa AI
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* Grant Bonus Dialog */}
      <Dialog
        open={Boolean(grantTarget)}
        onOpenChange={(open) => {
          if (!open && !grantMutation.isPending) {
            setGrantTarget(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Gia hạn lượt hỏi AI
            </DialogTitle>
            <DialogDescription>
              Cộng thêm lượt hỏi và hạn mức token cho học viên trong ngày{" "}
              <span className="font-semibold text-foreground">
                {formatDisplayDate(selectedDate)}
              </span>
              .
            </DialogDescription>
          </DialogHeader>

          {grantTarget && (
            <form onSubmit={handleGrantSubmit} className="space-y-4">
              <div className="rounded-xl border bg-muted/40 p-3.5 text-sm">
                <p className="font-semibold text-foreground">{grantTarget.fullName}</p>
                <p className="text-xs text-muted-foreground">
                  {grantTarget.email || grantTarget.username || grantTarget.userId}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                  <Badge variant="secondary">
                    Đã dùng: {grantTarget.queryCount} / {grantTarget.effectiveDailyLimit} lượt
                  </Badge>
                  {grantTarget.bonusQueries > 0 && (
                    <Badge className="bg-indigo-500/10 text-indigo-700 hover:bg-indigo-500/10">
                      Đang có +{grantTarget.bonusQueries} lượt gia hạn
                    </Badge>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label>Chọn nhanh số lượt cộng thêm</Label>
                <div className="grid grid-cols-4 gap-2">
                  {BONUS_PRESETS.map((preset) => {
                    const active = parsedBonusAmount === preset;
                    return (
                      <Button
                        key={preset}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        onClick={() => setBonusAmount(String(preset))}
                      >
                        +{preset}
                      </Button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="bonus-queries-input">
                  Số lượt cộng thêm (1 – 500)
                </Label>
                <Input
                  id="bonus-queries-input"
                  type="number"
                  min={1}
                  max={500}
                  required
                  value={bonusAmount}
                  onChange={(e) => setBonusAmount(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="bonus-reason-input">
                  Ghi chú lý do (không bắt buộc)
                </Label>
                <Input
                  id="bonus-reason-input"
                  maxLength={255}
                  placeholder="VD: Hỗ trợ học viên ôn thi sát hạch ngày mai"
                  value={bonusReason}
                  onChange={(e) => setBonusReason(e.target.value)}
                />
              </div>

              {isBonusValid && (
                <div className="rounded-xl border border-primary/20 bg-primary/5 px-3.5 py-2.5 text-xs text-primary">
                  Sau khi gia hạn: hạn mức ngày {formatDisplayDate(selectedDate)} sẽ tăng từ{" "}
                  <strong>{grantTarget.effectiveDailyLimit}</strong> →{" "}
                  <strong>{grantTarget.effectiveDailyLimit + parsedBonusAmount} lượt</strong>{" "}
                  (cộng thêm +
                  {(parsedBonusAmount * TOKENS_PER_BONUS_QUERY).toLocaleString("vi-VN")} token).
                </div>
              )}

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setGrantTarget(null)}
                  disabled={grantMutation.isPending}
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  disabled={!isBonusValid || grantMutation.isPending}
                >
                  {grantMutation.isPending
                    ? "Đang gia hạn..."
                    : isBonusValid
                      ? `Xác nhận +${parsedBonusAmount} lượt`
                      : "Xác nhận gia hạn"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Lock User AI Dialog */}
      <Dialog
        open={Boolean(lockTarget)}
        onOpenChange={(open) => {
          if (!open && !lockMutation.isPending) {
            setLockTarget(null);
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <Lock className="h-5 w-5" />
              Khóa quyền sử dụng Trợ lý AI
            </DialogTitle>
            <DialogDescription>
              Học viên bị khóa sẽ không thể gửi câu hỏi tới Trợ lý AI cho đến khi hết hạn hoặc được mở khóa.
            </DialogDescription>
          </DialogHeader>

          {lockTarget && (
            <form onSubmit={handleLockSubmit} className="space-y-4">
              <div className="rounded-xl border bg-muted/40 p-3.5 text-sm">
                <p className="font-semibold text-foreground">{lockTarget.fullName}</p>
                <p className="text-xs text-muted-foreground">
                  {lockTarget.email || lockTarget.username || lockTarget.userId}
                </p>
              </div>

              <div className="space-y-2">
                <Label>Chọn thời hạn khóa</Label>
                <div className="grid grid-cols-4 gap-2">
                  {LOCK_DAY_PRESETS.map((days) => {
                    const active = lockMode === "temporary" && parsedLockDays === days;
                    return (
                      <Button
                        key={days}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        onClick={() => {
                          setLockMode("temporary");
                          setLockDays(String(days));
                        }}
                      >
                        {days === 1 ? "1 ngày (MĐ)" : `${days} ngày`}
                      </Button>
                    );
                  })}
                  <Button
                    type="button"
                    size="sm"
                    variant={lockMode === "permanent" ? "destructive" : "outline"}
                    onClick={() => setLockMode("permanent")}
                  >
                    Vĩnh viễn
                  </Button>
                </div>
              </div>

              {lockMode === "temporary" && (
                <div className="space-y-2">
                  <Label htmlFor="lock-days-input">Số ngày khóa tùy chỉnh (1 – 3650 ngày)</Label>
                  <Input
                    id="lock-days-input"
                    type="number"
                    min={1}
                    max={3650}
                    required
                    value={lockDays}
                    onChange={(e) => setLockDays(e.target.value)}
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="lock-reason-input">Lý do khóa (hiển thị cho học viên)</Label>
                <Input
                  id="lock-reason-input"
                  maxLength={500}
                  placeholder="VD: Gửi truy vấn spam hoặc lạm dụng câu hỏi ngoài phạm vi"
                  value={lockReason}
                  onChange={(e) => setLockReason(e.target.value)}
                />
              </div>

              <DialogFooter className="gap-2 sm:gap-0">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setLockTarget(null)}
                  disabled={lockMutation.isPending}
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  disabled={!isLockValid || lockMutation.isPending}
                >
                  {lockMutation.isPending
                    ? "Đang khóa..."
                    : lockMode === "permanent"
                      ? "Xác nhận khóa vĩnh viễn"
                      : `Xác nhận khóa ${isLockValid ? parsedLockDays : 1} ngày`}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function AdminAiUsagePage() {
  return (
    <RequireAdmin>
      <AdminAiUsageContent />
    </RequireAdmin>
  );
}
