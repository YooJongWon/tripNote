"use client";

import type { RefObject } from "react";
import { ChevronRight, MapPin, Plus, Route } from "lucide-react";
import { placeCategoryLabels, readTripItemDetails } from "@/lib/trip-item-details";
import type { TripItem } from "@/lib/types";
import styles from "./trip-item-lists.module.css";

const placeCategories = ["food", "sightseeing", "uncategorized"] as const;

type SavedPlacesProps = {
  items: TripItem[];
  loading: boolean;
  routeUrl: string | null;
  addButtonRef: RefObject<HTMLButtonElement | null>;
  onAdd: () => void;
  onView: (id: string) => void;
};

export default function SavedPlaces({ items, loading, routeUrl, addButtonRef, onAdd, onView }: SavedPlacesProps) {
  const groups: Record<(typeof placeCategories)[number], TripItem[]> = { food: [], sightseeing: [], uncategorized: [] };
  for (const item of items) {
    const category = readTripItemDetails(item.detail).placeCategory ?? "uncategorized";
    groups[category].push(item);
  }

  return <section id="trip-places" className={"detail-section " + styles.section} aria-labelledby="trip-places-title" tabIndex={-1}>
    <div className={"detail-section-title " + styles.sectionTitle}>
      <div>
        <span className="mini-icon mint"><MapPin size={16} aria-hidden="true"/></span>
        <h3 id="trip-places-title">저장한 장소</h3>
      </div>
      <div className={styles.actions}>
        {!loading && routeUrl && <a href={routeUrl} target="_blank" rel="noreferrer" className={styles.route}>
          <Route size={15} aria-hidden="true"/> 경로 보기
        </a>}
        <button ref={addButtonRef} type="button" className={styles.add} disabled={loading} onClick={onAdd}>
          <Plus size={15} aria-hidden="true"/> 장소 추가
        </button>
      </div>
    </div>

    {loading ? <p className="subtle-empty" role="status">장소를 불러오는 중이에요.</p> : items.length === 0 ? (
      <p className="subtle-empty">아직 저장한 장소가 없어요.</p>
    ) : (
      <div className={styles.listFrame}>
        {placeCategories.map(category => groups[category].length > 0 && <section
          key={category}
          className={styles.placeGroup}
          aria-labelledby={"trip-place-category-" + category}
        >
          <h4 id={"trip-place-category-" + category}>{placeCategoryLabels[category]}</h4>
          <ul>{groups[category].map(item => <li className={styles.row} key={item.id}>
            <button type="button" className={styles.placeButton} aria-haspopup="dialog" onClick={() => onView(item.id)}>
              <span className={styles.placeName}>{item.title}</span>
              <span className={styles.rowEnd}>
                <span className={styles.status} data-status={item.done ? "done" : "todo"}>{item.done ? "방문 완료" : "방문 예정"}</span>
                <ChevronRight size={15} aria-hidden="true"/>
              </span>
            </button>
          </li>)}</ul>
        </section>)}
      </div>
    )}
  </section>;
}
