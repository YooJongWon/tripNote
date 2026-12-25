"use client";

import { useRef, useState } from "react";
import { CalendarDays, Check, Clock3, ExternalLink, MapPin, Pencil, Trash2, X } from "lucide-react";
import { formatItineraryDate, formatItineraryTime } from "@/lib/itinerary-dates";
import { getMapLink, getMapSearchUrl, getWebUrl, placeCategoryLabels, preparationLabels, readTripItemDetails, type PreparationStatus } from "@/lib/trip-item-details";
import type { TripItem } from "@/lib/types";

type TripItemDetailsViewProps = {
  item: TripItem;
  startDate: string | null;
  action: "status" | "delete" | null;
  message: string;
  statusMessage: string;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onSetStatus: (status?: PreparationStatus) => void;
};

export default function TripItemDetailsView({ item, startDate, action, message, statusMessage, onClose, onEdit, onDelete, onSetStatus }: TripItemDetailsViewProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const deleteButton = useRef<HTMLButtonElement>(null);
  const details = readTripItemDetails(item.detail);
  const isPreparation = item.kind === "checklist";
  const isPlace = item.kind === "place";
  const itemName = isPreparation ? "준비 항목" : isPlace ? "장소" : "일정";
  const location = item.address?.trim() ?? "";
  const sourceUrl = isPreparation ? getWebUrl(location) : null;
  const mapUrl = !isPreparation && location ? getMapLink(location) ?? getMapSearchUrl(location) : null;
  const time = formatItineraryTime(details.startTime, details.endTime);
  const prepStatus = item.done ? "done" : details.preparationStatus ?? "todo";
  const pending = action !== null;
  const statusChangeLabel = (isPlace ? "방문 " : "") + (item.done ? "예정으로 변경" : "완료로 표시");

  return <div className="trip-modal itinerary-detail">
    <button className="modal-close" type="button" aria-label={itemName + " 상세 닫기"} autoFocus disabled={pending} onClick={onClose}>
      <X size={20} aria-hidden="true"/>
    </button>
    <header className="itinerary-detail-header">
      <div className="itinerary-detail-meta">
        {item.kind === "itinerary" && <>
          <span><CalendarDays size={15} aria-hidden="true"/>{formatItineraryDate(item.item_date, startDate, true)}</span>
          {time && <span><Clock3 size={15} aria-hidden="true"/>{time}</span>}
        </>}
        {isPlace && <span><MapPin size={15} aria-hidden="true"/>{placeCategoryLabels[details.placeCategory ?? "uncategorized"]}</span>}
        {isPreparation ? <span>{itemName}</span> : <span className="itinerary-status" data-complete={item.done}>
          {isPlace ? (item.done ? "방문 완료" : "방문 예정") : (item.done ? "완료" : "예정")}
        </span>}
      </div>
      <h2 id="item-dialog-title">{item.title}</h2>
    </header>

    <div className="itinerary-detail-content">
      {details.qrImage && <figure className="itinerary-detail-qr">
        <figcaption>예약 QR</figcaption>
        <img src={details.qrImage} alt={item.title + " 예약 QR"}/>
      </figure>}
      {details.text && <section className="itinerary-detail-block">
        <h3>{item.kind === "itinerary" ? "일정 메모" : "메모"}</h3>
        <p className="itinerary-memo">{details.text.split(/(https?:\/\/[^\s<>"']+)/gi).map((part, index) => {
          const href = index % 2 ? getWebUrl(part) : null;
          return href ? <a href={href} target="_blank" rel="noreferrer" key={index}>{part}</a> : part;
        })}</p>
      </section>}
      {mapUrl && <section className="itinerary-detail-block">
        <h3>위치</h3>
        <p>{location}</p>
        <a className="itinerary-map" href={mapUrl} target="_blank" rel="noreferrer"><MapPin size={15} aria-hidden="true"/> 지도 열기</a>
      </section>}
      {sourceUrl && <section className="itinerary-detail-block">
        <h3>예약·참고 링크</h3>
        <a className="itinerary-map" href={sourceUrl} target="_blank" rel="noreferrer"><ExternalLink size={15} aria-hidden="true"/> 링크 열기</a>
      </section>}
      {details.attachment && <section className="itinerary-detail-block">
        <h3>첨부 파일</h3>
        <button className="itinerary-map attachment-preview-trigger" type="button" onClick={() => setPreviewOpen(true)}>
          {details.attachment.name} · 미리보기
        </button>
      </section>}
      {!details.qrImage && !details.text && !mapUrl && !sourceUrl && !details.attachment &&
        <p className="subtle-empty">등록한 상세 정보가 없어요.</p>}
    </div>

    {previewOpen && details.attachment && <div className="attachment-preview-backdrop" onMouseDown={event => {
      if (event.target === event.currentTarget) setPreviewOpen(false);
    }}>
      <section className="attachment-preview-dialog" role="dialog" aria-modal="true" aria-label={details.attachment.name + " 미리보기"}>
        <header><strong>{details.attachment.name}</strong><button type="button" aria-label="미리보기 닫기" onClick={() => setPreviewOpen(false)}><X size={18} aria-hidden="true"/></button></header>
        <div className="attachment-preview-content">
          {details.attachment.dataUrl.startsWith("data:application/pdf")
            ? <iframe title={details.attachment.name} src={details.attachment.dataUrl + "#toolbar=0&navpanes=0"} />
            : <img src={details.attachment.dataUrl} alt={details.attachment.name} />}
        </div>
      </section>
    </div>}

    {message && <p className="item-dialog-error" role="alert">{message}</p>}
    {statusMessage && <p className="form-message" role="status">{statusMessage}</p>}
    {confirmDelete ? <div className="itinerary-delete-confirm" role="group" aria-label={itemName + " 삭제 확인"}>
      <p>{itemName}{isPlace ? "를" : "을"} 삭제할까요?</p>
      <div className="itinerary-detail-actions">
        <button type="button" autoFocus disabled={pending} onClick={() => {
          setConfirmDelete(false);
          requestAnimationFrame(() => deleteButton.current?.focus());
        }}>취소</button>
        <button className="itinerary-delete-confirm-button" type="button" disabled={pending} onClick={onDelete}>
          {action === "delete" ? "삭제 중…" : itemName + " 삭제"}
        </button>
      </div>
    </div> : <div className="itinerary-detail-actions" aria-busy={pending}>
      <button className="itinerary-delete" ref={deleteButton} type="button" disabled={pending} onClick={() => setConfirmDelete(true)}>
        <Trash2 size={15} aria-hidden="true"/> 삭제
      </button>
      {isPreparation ? <label className="trip-status-control">상태
        <select value={prepStatus} disabled={pending} onChange={event => onSetStatus(event.target.value as PreparationStatus)}>
          {Object.entries(preparationLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label> : <button className="itinerary-toggle" type="button" disabled={pending} onClick={() => onSetStatus()}>
        <Check size={15} aria-hidden="true"/>{action === "status" ? "변경 중…" : statusChangeLabel}
      </button>}
      <button type="button" disabled={pending} onClick={onEdit}><Pencil size={15} aria-hidden="true"/> 수정</button>
    </div>}
  </div>;
}
