"use client";

import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { Trip } from "@/lib/types";
import styles from "./trip-workspace.module.css";

type TripPatch = Pick<Trip, "title" | "destination" | "start_date" | "end_date" | "note">;

type TripEditorProps = {
  trip: Trip;
  onSave: (patch: TripPatch) => Promise<boolean>;
  onDelete: () => void;
};

export default function TripEditor({ trip, onSave, onDelete }: TripEditorProps) {
  const [open, setOpen] = useState(false);
  const [clearStart, setClearStart] = useState(false);
  const [clearEnd, setClearEnd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function closeEditor() {
    setOpen(false);
    setClearStart(false);
    setClearEnd(false);
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const title = String(fields.get("title") ?? "").trim();
    const startInput = form.elements.namedItem("start_date") as HTMLInputElement;
    const endInput = form.elements.namedItem("end_date") as HTMLInputElement;
    const startDate = clearStart ? null : startInput.value || null;
    const endDate = clearEnd ? null : endInput.value || null;

    if (!title || title.length > 120) {
      setError("여행 이름을 1~120자로 입력해 주세요.");
      return;
    }
    if ((!clearStart && (startInput.validity.badInput || (trip.start_date && !startDate))) ||
        (!clearEnd && (endInput.validity.badInput || (trip.end_date && !endDate))) ||
        [startDate, endDate].some(date => date && !/^\d{4}-\d{2}-\d{2}$/.test(date))) {
      setError("날짜의 연도·월·일을 모두 입력해 주세요. 날짜를 비우려면 날짜 지우기를 선택하세요.");
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setError("돌아오는 날은 출발일보다 빠를 수 없어요.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const saved = await onSave({
        title,
        destination: String(fields.get("destination") ?? "").trim(),
        start_date: startDate,
        end_date: endDate,
        note: String(fields.get("note") ?? ""),
      });
      if (saved) closeEditor();
      else setError("여행 정보를 저장하지 못했어요. 입력을 확인하고 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return <details className={styles.management} open={open}>
    <summary onClick={event => {
      event.preventDefault();
      if (busy) return;
      if (open) closeEditor();
      else setOpen(true);
    }}>여행 정보 편집</summary>
    {open && <div className={styles.managementBody}>
      <form className="trip-editor" onSubmit={submit} onChange={() => setError("")} noValidate>
        <label>여행 이름<input name="title" defaultValue={trip.title} maxLength={120} required disabled={busy}/></label>
        <label>목적지<input name="destination" defaultValue={trip.destination} disabled={busy}/></label>
        <div className="trip-edit-date">
          <label>출발일<input name="start_date" type="date" defaultValue={trip.start_date ?? ""} disabled={busy || clearStart}/></label>
          {trip.start_date && <label className="trip-clear-date">
            <input type="checkbox" checked={clearStart} onChange={event => setClearStart(event.target.checked)} disabled={busy}/> 출발일 지우기
          </label>}
        </div>
        <div className="trip-edit-date">
          <label>돌아오는 날<input name="end_date" type="date" defaultValue={trip.end_date ?? ""} disabled={busy || clearEnd}/></label>
          {trip.end_date && <label className="trip-clear-date">
            <input type="checkbox" checked={clearEnd} onChange={event => setClearEnd(event.target.checked)} disabled={busy}/> 귀국일 지우기
          </label>}
        </div>
        <label className="wide-label">여행 메모<textarea name="note" rows={3} defaultValue={trip.note}
          placeholder="여행에 필요한 내용을 적어보세요" disabled={busy}/></label>
        {error && <p className="item-dialog-error wide-label" role="alert">{error}</p>}
        <div className="trip-editor-actions wide-label">
          <button className="outline-button" type="button" onClick={closeEditor} disabled={busy}>취소</button>
          <button className="primary-button compact" type="submit" disabled={busy}>{busy ? "저장 중…" : "여행 정보 저장"}</button>
        </div>
      </form>
      <button className={"text-danger " + styles.removeTrip} type="button" onClick={onDelete} disabled={busy}>
        <X size={15} aria-hidden="true"/> 여행 삭제
      </button>
    </div>}
  </details>;
}
