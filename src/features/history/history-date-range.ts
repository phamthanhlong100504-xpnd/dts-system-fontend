export type HistoryDateRange = { start: string; end: string };

export const historyPeriodOptions = [
  ["LAST_7_DAYS", "7 ngày gần đây"],
  ["LAST_30_DAYS", "30 ngày gần đây"],
  ["LAST_90_DAYS", "90 ngày gần đây"],
  ["ALL", "Tất cả thời gian"],
] as const;

export function historyDateBounds({ start, end }: HistoryDateRange) {
  const from = new Date(`${start}T00:00:00+07:00`);
  // Result treats the upper bound as exclusive. Use the next local midnight.
  const to = new Date(Date.parse(`${end}T00:00:00+07:00`) + 86_400_000);
  return { from: from.toISOString(), to: to.toISOString() };
}

export function historyLocalDay(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const take = (type: string) => parts.find((part) => part.type === type)?.value;
  return `${take("year")}-${take("month")}-${take("day")}`;
}
