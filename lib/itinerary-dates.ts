const DAY_MS = 86_400_000;
const dateOptions = { month: "long", day: "numeric", weekday: "short", timeZone: "UTC" } as const;
const dayLabel = new Intl.DateTimeFormat("ko-KR", dateOptions);
const fullDayLabel = new Intl.DateTimeFormat("ko-KR", { ...dateOptions, year: "numeric" });

function dateAtUtcMidnight(date: string): Date {
  return new Date(date + "T00:00:00Z");
}

export function getEarliestItineraryDate(startDate: string | null): string | undefined {
  if (!startDate) return;
  const start = dateAtUtcMidnight(startDate).getTime();
  return Number.isFinite(start) ? new Date(start - DAY_MS).toISOString().slice(0, 10) : startDate;
}

export function formatItineraryDate(date: string | null, startDate: string | null, includeYear = false): string {
  if (!date) return "날짜 미정";
  const day = dateAtUtcMidnight(date);
  if (Number.isNaN(day.getTime())) return date;

  const label = (includeYear ? fullDayLabel : dayLabel).format(day);
  if (!startDate) return label;
  const dayNumber = 1 + (day.getTime() - dateAtUtcMidnight(startDate).getTime()) / DAY_MS;
  return dayNumber >= 0 ? dayNumber + "일차 · " + label : label;
}

export function formatItineraryTime(startTime?: string, endTime?: string): string {
  if (!startTime) return endTime ?? "";
  if (!endTime) return startTime;
  return startTime + " – " + (endTime < startTime ? "익일 " : "") + endTime;
}
