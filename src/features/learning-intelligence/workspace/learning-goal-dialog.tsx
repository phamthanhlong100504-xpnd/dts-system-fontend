"use client";

import { useId, useState } from "react";
import { Info, LockKeyhole, SlidersHorizontal, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { learningStyles as simulationStyles } from "@/features/simulations/components/learning-ui";
import dialogStyles from "@/features/simulations/components/simulation-dialog-layout.module.css";
import { canSetDailyMinutes, type StudyGoal, type StudyPlanSnapshot } from "../study-schedule/study-schedule";
import { learningIcon, learningLink, learningType, workspaceInset } from "./learning-presentation";

const goalOptions: Partial<Record<number, string>> = { 15: "Nhẹ nhàng", 25: "Vừa phải", 40: "Tập trung" };
const selectClass = "h-10 w-full rounded-lg border border-border bg-card px-3 text-sm focus-visible:outline-2 focus-visible:outline-[#0758d9]";

export function LearningGoalDialog({ licenseClass, snapshot, onSave, disabled, presentation, triggerClassName, label = "Điều chỉnh mục tiêu" }: {
  licenseClass: string;
  snapshot?: StudyPlanSnapshot;
  onSave?: (goal: StudyGoal) => Promise<boolean>;
  disabled?: boolean;
  label?: string;
  presentation?: "cards";
  triggerClassName?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [minutes, setMinutes] = useState("");
  const [timezone, setTimezone] = useState("");
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const policy = snapshot?.goalOptions;
  const range = policy?.minuteRange;
  const canEdit = Boolean((range || policy?.minutes.length) && policy?.timezones.length && onSave);
  const dailyMinutes = /^[0-9]+$/.test(minutes) ? Number(minutes) : NaN;
  const validMinutes = policy ? canSetDailyMinutes(policy, dailyMinutes) : false;
  const invalidMinutes = minutes !== "" && !validMinutes;
  const cardLayout = presentation === "cards";
  const locked = disabled || saving;
  const canSave = canEdit && !locked && validMinutes && policy?.timezones.includes(timezone) &&
    (snapshot?.goal?.dailyMinutes !== dailyMinutes || snapshot?.goal?.timezone !== timezone);

  function changeOpen(value: boolean) {
    if (!value && saving) return;
    if (value) {
      setMinutes(snapshot?.goal?.dailyMinutes ? String(snapshot.goal.dailyMinutes) : "");
      setTimezone(snapshot?.goal?.timezone ?? snapshot?.timezone ?? "");
      setFailed(false);
    }
    setOpen(value);
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <button type="button" className={cn(learningLink, "text-left", triggerClassName)}>
          <SlidersHorizontal className="size-3.5 shrink-0" strokeWidth={1.7} aria-hidden="true" />
          {label}
        </button>
      </DialogTrigger>
      <DialogContent className="font-dts max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto rounded-[18px] border border-[#dce2f7] p-0 sm:max-w-[500px] dark:border-border">
        <DialogHeader className={cn(dialogStyles.header, "border-b border-[#dce2f7] bg-[#eef2ff] px-4 pb-4 pt-5 sm:px-6 dark:border-border dark:bg-muted")}>
          <span className={cn(learningIcon, "size-10 bg-white dark:bg-card")}><Target className="size-5" aria-hidden="true" /></span>
          <DialogTitle className={cn(dialogStyles.title, "text-[18px] font-bold leading-7 text-[#172335] dark:text-foreground")}>
            {label} học tập
          </DialogTitle>
          <span aria-hidden="true" />
        </DialogHeader>
        <div className="space-y-4 p-4 sm:p-6">
          <DialogDescription className={cn(simulationStyles.body, "dark:text-muted-foreground")}>
            Chọn thời lượng học hằng ngày phù hợp với bạn.
          </DialogDescription>
          <div className={cn(workspaceInset, "flex flex-wrap items-center justify-between gap-2 px-3 py-2.5")}>
            <span className={cn(learningType.body, "inline-flex items-center gap-2")}>
              <LockKeyhole className="size-4 shrink-0" aria-hidden="true" /> Hạng GPLX đang học
            </span>
            <span className="text-[14.5px] font-semibold text-[#172335] dark:text-foreground">Hạng {licenseClass}</span>
          </div>
          <form className="space-y-4" onSubmit={async (event) => {
            event.preventDefault();
            if (!canSave || !onSave) return;
            setFailed(false);
            setSaving(true);
            try {
              if (await onSave({ dailyMinutes, timezone })) setOpen(false);
              else setFailed(true);
            } catch {
              setFailed(true);
            } finally {
              setSaving(false);
            }
          }}>
            {canEdit && policy ? (
              <div className={cn("grid gap-3", !cardLayout && "sm:grid-cols-2")}>
                {cardLayout ? (
                  <fieldset className="min-w-0 space-y-2" disabled={locked}>
                    <legend className={learningType.itemTitle}>Thời lượng học mỗi ngày</legend>
                    <div className="grid grid-cols-3 gap-2">
                      {policy.minutes.map((value) => (
                        <label key={value} className={cn("relative flex min-w-0 cursor-pointer flex-col rounded-xl border border-[#d8e0ee] bg-card p-2 focus-within:ring-2 focus-within:ring-[#0758d9] sm:p-3 dark:border-border",
                          dailyMinutes === value && "border-[#0758d9] bg-[#eef2ff] dark:border-[#a3c7ff] dark:bg-muted")}>
                          <input name={`${id}-minutes`} type="radio" value={value} checked={dailyMinutes === value}
                            onChange={(event) => setMinutes(event.target.value)}
                            className="absolute right-2 top-2 accent-[#0758d9]" aria-label={`${value} phút/ngày`} />
                          <span className={cn(learningType.sectionTitle, "mt-4 tabular-nums")}>{value}</span>
                          <span className={learningType.body}>phút/ngày</span>
                          {goalOptions[value] && <span className="mt-1 text-xs leading-5 text-muted-foreground">{goalOptions[value]}</span>}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                ) : (
                  <div className="min-w-0 space-y-1">
                    <label htmlFor={`${id}-minutes`} className={learningType.body}>Thời lượng mỗi ngày</label>
                    <select id={`${id}-minutes`} className={selectClass} value={policy.minutes.includes(dailyMinutes) ? dailyMinutes : ""}
                      onChange={(event) => setMinutes(event.target.value)} disabled={locked}>
                      <option value="" disabled>Chọn số phút</option>
                      {policy.minutes.map((value) => <option key={value} value={value}>{value} phút</option>)}
                    </select>
                  </div>
                )}
                {range && (
                  <div className="min-w-0 space-y-1">
                    <label htmlFor={`${id}-custom-minutes`} className={learningType.itemTitle}>Số phút tùy chỉnh</label>
                    <div className="flex items-center gap-2">
                      <input id={`${id}-custom-minutes`} type="text" inputMode="numeric" value={minutes}
                        onChange={(event) => setMinutes(event.target.value)} disabled={locked}
                        aria-invalid={invalidMinutes} aria-describedby={`${id}-minute-range`}
                        className={cn(selectClass, "max-w-32 tabular-nums", invalidMinutes && "border-destructive")} />
                      <span className={learningType.body}>phút/ngày</span>
                    </div>
                    <p id={`${id}-minute-range`} className={cn(learningType.body, invalidMinutes && "text-destructive")}>
                      Nhập số nguyên từ {range.min} đến {range.max} phút.
                    </p>
                  </div>
                )}
                {(!cardLayout || policy.timezones.length > 1 || !policy.timezones.includes(timezone)) && (
                  <div className="min-w-0 space-y-1">
                    <label htmlFor={`${id}-timezone`} className={learningType.body}>Múi giờ</label>
                    <select id={`${id}-timezone`} className={selectClass} value={timezone}
                      onChange={(event) => setTimezone(event.target.value)} disabled={locked}>
                      <option value="" disabled>Chọn múi giờ</option>
                      {policy.timezones.map((value) => <option key={value} value={value}>{value}</option>)}
                    </select>
                  </div>
                )}
                {cardLayout && (
                  <p className={cn(workspaceInset, learningType.body, "flex items-start gap-2 p-3")}>
                    <Info className="mt-0.5 size-4 shrink-0" strokeWidth={1.7} aria-hidden="true" />
                    Mục tiêu mới áp dụng cho kế hoạch học tiếp theo. Tiến độ của bài luyện hiện tại được giữ nguyên.
                  </p>
                )}
              </div>
            ) : <p className={cn(learningType.body, workspaceInset, "p-3")}>Chưa tải được các lựa chọn thời lượng cho hạng này.</p>}
            {failed && <p role="status" className={learningType.body}>Chưa xác nhận được mục tiêu. Kiểm tra lại kế hoạch trước khi lưu tiếp.</p>}
            <div className="flex flex-wrap justify-center gap-3 border-t border-border pt-4">
              <DialogClose asChild><Button type="button" variant="secondary" disabled={saving} className={simulationStyles.secondary}>Hủy</Button></DialogClose>
              <Button type="submit" disabled={!canSave} className={simulationStyles.primary}>{saving ? "Đang lưu…" : "Lưu mục tiêu"}</Button>
            </div>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
