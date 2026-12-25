"use client";

import type { RefObject } from "react";
import { ChevronRight, ClipboardList, Link2, Paperclip, Plus } from "lucide-react";
import { getWebUrl, preparationLabels } from "@/lib/trip-item-details";
import type { TripItemSummary } from "@/lib/types";
import styles from "./trip-item-lists.module.css";

type PreparationProps = {
  items: TripItemSummary[];
  loading: boolean;
  addButtonRef: RefObject<HTMLButtonElement | null>;
  onAdd: () => void;
  onView: (id: string) => void;
};

export default function Preparation({ items, loading, addButtonRef, onAdd, onView }: PreparationProps) {
  const complete = items.filter(item => item.done).length;

  return <section id="trip-preparation" className={"detail-section " + styles.section} aria-labelledby="trip-preparation-title" tabIndex={-1}>
    <div className={"detail-section-title " + styles.sectionTitle}>
      <div>
        <span className="mini-icon peach"><ClipboardList size={16} aria-hidden="true"/></span>
        <div>
          <h3 id="trip-preparation-title">여행 준비</h3>
          {!loading && items.length > 0 && <div className={styles.progress}>
            <progress value={complete} max={items.length} aria-label="여행 준비 완료율"/>
            <span>{complete} / {items.length} 완료</span>
          </div>}
        </div>
      </div>
      <button ref={addButtonRef} type="button" className={styles.add} disabled={loading} onClick={onAdd}>
        <Plus size={15} aria-hidden="true"/> 준비 항목 추가
      </button>
    </div>

    {loading ? <p className="subtle-empty" role="status">준비 항목을 불러오는 중이에요.</p> : items.length === 0 ? (
      <p className="subtle-empty">아직 준비 항목이 없어요.</p>
    ) : (
      <div className={styles.listFrame}>
        <table className={styles.table} aria-label="여행 준비 항목">
          <thead><tr>
            <th scope="col">준비 항목</th>
            <th scope="col" className={styles.statusColumn}>상태</th>
            <th scope="col" className={styles.assetsColumn}>자료</th>
          </tr></thead>
          <tbody>{items.map(item => {
            const status = item.done ? "done" : item.list_metadata.preparationStatus ?? "todo";
            const { hasAttachment } = item.list_metadata;
            const hasSource = Boolean(item.address && getWebUrl(item.address));

            return <tr key={item.id} className={styles.row} onClick={event => {
              event.currentTarget.querySelector("button")?.focus({ preventScroll: true });
              onView(item.id);
            }}>
              <td><button type="button" className={styles.titleButton} aria-haspopup="dialog">{item.title}</button></td>
              <td><span className={styles.status} data-status={status}>{preparationLabels[status]}</span></td>
              <td><span className={styles.rowEnd}>
                <span className={styles.indicators}>
                  {hasSource && <span role="img" aria-label="출처 링크" title="출처 링크"><Link2 size={14} aria-hidden="true"/></span>}
                  {hasAttachment && <span role="img" aria-label="첨부 파일" title="첨부 파일"><Paperclip size={14} aria-hidden="true"/></span>}
                  {!hasSource && !hasAttachment && <span role="img" aria-label="자료 없음">—</span>}
                </span>
                <ChevronRight size={15} aria-hidden="true"/>
              </span></td>
            </tr>;
          })}</tbody>
        </table>
      </div>
    )}
  </section>;
}
