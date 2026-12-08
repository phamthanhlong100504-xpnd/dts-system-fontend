"use client";

import { useState } from "react";
import { Popover } from "radix-ui";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { historyLocalDay, historyPeriodOptions, type HistoryDateRange } from "../history-date-range";
import type { HistoryPeriodFilter } from "../history-types";

const dateOption = "rounded-md px-3 py-2 text-left text-sm hover:bg-[#eef2ff] aria-pressed:bg-[#eef2ff] aria-pressed:text-[#0758d9]";
const weekdays = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const formatDay = (day: string) => day.split("-").reverse().join("/");
const formatKey = (year: number, month: number, day: number) =>
  `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

export function HistoryDateFilter({ period, selected, onPeriodChange, onRangeChange }: {
  period: HistoryPeriodFilter;
  selected: HistoryDateRange | null;
  onPeriodChange: (period: HistoryPeriodFilter) => void;
  onRangeChange: (range: HistoryDateRange) => void;
}) {
  const today = historyLocalDay();
  const [currentYear, currentMonth] = today.split("-").map(Number);
  const [open, setOpen] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [month, setMonth] = useState(() => new Date(Date.UTC(currentYear, currentMonth - 1, 1)));
  const [start, setStart] = useState<string>();
  const [hover, setHover] = useState<string>();
  const year = month.getUTCFullYear();
  const monthIndex = month.getUTCMonth();
  const startColumn = (month.getUTCDay() + 6) % 7;
  const numberOfDays = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const years = Array.from({ length: currentYear - 1899 }, (_, index) => currentYear - index);
  const label = selected
    ? `${formatDay(selected.start)} – ${formatDay(selected.end)}`
    : historyPeriodOptions.find(([key]) => key === period)?.[1] ?? "Chọn khoảng thời gian";

  function openCalendar() {
    const [y, m] = (selected?.end ?? today).split("-").map(Number);
    setMonth(new Date(Date.UTC(y, m - 1, 1)));
    setShowCalendar(true);
    setStart(undefined);
    setHover(undefined);
  }

  function selectDay(day: string) {
    if (!start) {
      setStart(day);
      setHover(undefined);
      return;
    }
    onRangeChange(start <= day ? { start, end: day } : { start: day, end: start });
    setOpen(false);
  }

  return (
    <div className="block min-w-[175px] flex-1 sm:flex-none">
      <span className="mb-[0.6cm] block text-[11.5px] font-semibold uppercase tracking-[0.08em] text-[#101827]">Thời gian</span>
      <Popover.Root open={open} onOpenChange={(next) => { setOpen(next); if (next) setShowCalendar(false); }}>
        <Popover.Trigger asChild>
          <button type="button" aria-label={`Thời gian: ${label}`} className="flex h-11 w-full items-center justify-between gap-3 rounded-[10px] border border-[#dfe5f2] bg-[#f5f7ff] px-3.5 text-left text-[14.5px] font-medium text-[#101827] hover:bg-[#eef2ff] focus-visible:outline-2 focus-visible:outline-[#76a6f8]">
            {label}<ChevronDown className="size-4 shrink-0 text-[#42556f]" aria-hidden="true" />
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content aria-label={showCalendar ? "Chọn khoảng thời gian" : "Bộ lọc thời gian"} align="start" sideOffset={6} collisionPadding={10}
            className="font-dts z-50 max-h-[var(--radix-popover-content-available-height)] max-w-[calc(100vw-20px)] overflow-auto rounded-xl border border-[#dce2ee] bg-white p-3 text-[#101828] shadow-xl">
            {!showCalendar ? (
              <div className="grid min-w-[195px] gap-1">
                {historyPeriodOptions.map(([key, title]) => (
                  <button key={key} type="button" aria-pressed={!selected && key === period}
                    onClick={() => { onPeriodChange(key); setOpen(false); }}
                    className={`${dateOption} aria-pressed:font-semibold`}>
                    {title}
                  </button>
                ))}
                <button type="button" onClick={openCalendar} aria-pressed={selected !== null} className={dateOption}>
                  Chọn khoảng thời gian
                </button>
              </div>
            ) : (
              <div className="w-[296px] max-w-full">
                <div className="flex items-center justify-between gap-1">
                  <button type="button" autoFocus aria-label="Tháng trước" disabled={year <= 1900 && monthIndex === 0}
                    className="rounded-md p-1.5 hover:bg-[#eef2ff] disabled:opacity-40"
                    onClick={() => setMonth(new Date(Date.UTC(year, monthIndex - 1, 1)))}><ChevronLeft className="size-4" /></button>
                  <select aria-label="Tháng" value={monthIndex} className="rounded-md border border-[#dce2ee] bg-white p-1.5 text-sm"
                    onChange={(event) => setMonth(new Date(Date.UTC(year, Number(event.target.value), 1)))}>
                    {Array.from({ length: year === currentYear ? currentMonth : 12 }, (_, index) => <option key={index} value={index}>Tháng {index + 1}</option>)}
                  </select>
                  <select aria-label="Năm" value={year} className="rounded-md border border-[#dce2ee] bg-white p-1.5 text-sm"
                    onChange={(event) => {
                      const next = Number(event.target.value);
                      setMonth(new Date(Date.UTC(next, next === currentYear ? Math.min(monthIndex, currentMonth - 1) : monthIndex, 1)));
                    }}>
                    {years.map((item) => <option key={item} value={item}>{item}</option>)}
                  </select>
                  <button type="button" aria-label="Tháng sau" disabled={year === currentYear && monthIndex === currentMonth - 1}
                    className="rounded-md p-1.5 hover:bg-[#eef2ff] disabled:opacity-40"
                    onClick={() => setMonth(new Date(Date.UTC(year, monthIndex + 1, 1)))}><ChevronRight className="size-4" /></button>
                </div>
                <p aria-live="polite" className="my-2 text-xs text-[#475467]">{start ? `Đã chọn ${formatDay(start)}. Chọn ngày kết thúc.` : "Chọn ngày bắt đầu."}</p>
                <div className="grid grid-cols-7 text-center text-sm" onMouseLeave={() => setHover(undefined)}>
                  {weekdays.map((day) => <span key={day} className="py-1 text-xs font-semibold text-[#475467]">{day}</span>)}
                  {Array.from({ length: startColumn }, (_, index) => <span key={`space-${index}`} />)}
                  {Array.from({ length: numberOfDays }, (_, index) => {
                    const key = formatKey(year, monthIndex, index + 1);
                    const first = start ?? selected?.start;
                    const last = start ? (hover ?? start) : selected?.end;
                    const between = first && last && (first <= key && key <= last || last <= key && key <= first);
                    const endpoint = key === first || key === last && !start;
                    return (
                      <button type="button" key={key} disabled={key > today} aria-label={formatDay(key)}
                        aria-pressed={Boolean(between)} onMouseEnter={() => setHover(key)} onFocus={() => setHover(key)}
                        onClick={() => selectDay(key)} className={cn(
                          "h-9 rounded-md hover:bg-[#eef2ff] focus-visible:outline-2 focus-visible:outline-[#0758d9] disabled:text-[#a1a9b7]",
                          between && "bg-[#e8efff] text-[#0758d9]",
                          endpoint && "bg-[#0758d9] font-semibold text-white hover:bg-[#064ab7]",
                        )}>{index + 1}</button>
                    );
                  })}
                </div>
              </div>
            )}
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
