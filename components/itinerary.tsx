"use client";

import { useEffect, useMemo, type RefObject } from "react";
import { CalendarDays, Check, ChevronRight, Plus } from "lucide-react";
import { formatItineraryDate, formatItineraryTime } from "@/lib/itinerary-dates";
import { readTripItemDetails } from "@/lib/trip-item-details";
import type { TripItem } from "@/lib/types";

type ScheduledItem = {
  item: TripItem;
  startTime?: string;
  endTime?: string;
};

type ItineraryProps = {
  items: TripItem[];
  startDate: string | null;
  loading: boolean;
  dateFilter: string | null;
  onDateFilter: (date: string | null) => void;
  onAdd: (date: string | null) => void;
  onView: (id: string) => void;
  addButtonRef: RefObject<HTMLButtonElement | null>;
};

export default function Itinerary({ items, startDate, loading, dateFilter, onDateFilter, onAdd, onView, addButtonRef }: ItineraryProps) {
  const groups = useMemo(() => {
    const days = new Map<string, ScheduledItem[]>();
    for (const item of items) {
      if (item.kind !== "itinerary") continue;
      const date = item.item_date ?? "";
      const { startTime, endTime } = readTripItemDetails(item.detail);
      const day = days.get(date) ?? [];
      day.push({ item, startTime, endTime });
      days.set(date, day);
    }
    for (const day of days.values()) {
      day.sort((a, b) => (a.startTime ?? a.endTime ?? "24:00").localeCompare(b.startTime ?? b.endTime ?? "24:00"));
    }
    return days;
  }, [items]);

  const dates = [...groups.keys()].filter(Boolean).sort();
  const showYear = new Set(dates.map(date => date.slice(0, 4))).size > 1;
  if (groups.has("")) dates.push("");

  const selectedDate = dateFilter !== null && groups.has(dateFilter) ? dateFilter : null;
  const visibleDates = selectedDate === null ? dates : [selectedDate];
  useEffect(() => {
    if (!loading && dateFilter !== selectedDate) onDateFilter(selectedDate);
  }, [dateFilter, selectedDate, loading, onDateFilter]);

  return <section id="trip-itinerary" className="detail-section itinerary-section" aria-labelledby="itinerary-title" tabIndex={-1}>
    <div className="detail-section-title">
      <div>
        <span className="mini-icon sky"><CalendarDays size={15} aria-hidden="true"/></span>
        <h2 id="itinerary-title">날짜별 일정</h2>
      </div>
      <button ref={addButtonRef} type="button" className="add-inline itinerary-add" disabled={loading} onClick={() => onAdd(selectedDate)}>
        <Plus size={16} aria-hidden="true"/> 일정 추가
      </button>
    </div>

    {dates.length > 0 && <div className="itinerary-filters" role="group" aria-label="일정 날짜">
      <button type="button" aria-pressed={selectedDate === null} disabled={loading} onClick={() => onDateFilter(null)}>전체 날짜</button>
      {dates.map(date => <button type="button" key={date} aria-pressed={selectedDate === date} disabled={loading} onClick={() => onDateFilter(date)}>
        {formatItineraryDate(date, startDate, showYear)}
      </button>)}
    </div>}

    {loading ? <p className="subtle-empty" role="status">일정을 불러오는 중이에요.</p> : dates.length > 0 ? (
      <div className="itinerary-table-wrap">
        <table className="itinerary-table" aria-label="여행 일정">
          <thead><tr><th scope="col">시간</th><th scope="col">일정</th><th scope="col">상태</th></tr></thead>
          {visibleDates.map(date => <tbody key={date}>
            <tr className="itinerary-day"><th scope="rowgroup" colSpan={3}>
              {date ? <time dateTime={date}>{formatItineraryDate(date, startDate, showYear)}</time> : "날짜 미정"}
            </th></tr>
            {groups.get(date)?.map(({ item, startTime, endTime }) => <tr className="itinerary-row" key={item.id} onClick={event => {
              event.currentTarget.querySelector("button")?.focus({ preventScroll: true });
              onView(item.id);
            }}>
              <td><span className="itinerary-row-time">{formatItineraryTime(startTime, endTime) || "시간 미정"}</span></td>
              <td><button type="button" className="itinerary-title-button" aria-haspopup="dialog">{item.title}</button></td>
              <td><span className="itinerary-row-status">
                <span className="itinerary-status" data-complete={item.done}>
                  {item.done && <Check size={13} aria-hidden="true"/>}{item.done ? "완료" : "예정"}
                </span>
                <ChevronRight size={16} aria-hidden="true"/>
              </span></td>
            </tr>)}
          </tbody>)}
        </table>
      </div>
    ) : <p className="subtle-empty">등록한 일정이 없어요.</p>}
  </section>;
}
