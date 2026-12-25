"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CalendarDays, ChevronRight, ClipboardList, Compass, KeyRound, LogOut, MapPin, Plus, X } from "lucide-react";
import Link from "next/link";
import Itinerary from "@/components/itinerary";
import Preparation from "@/components/preparation";
import SavedPlaces from "@/components/saved-places";
import TripItemDetailsView from "@/components/trip-item-details-view";
import TripItemDialog from "@/components/trip-item-dialog";
import TripEditor from "@/components/trip-editor";
import { getEarliestItineraryDate } from "@/lib/itinerary-dates";
import { PASSWORD_PAGE } from "@/lib/password";
import { createClient } from "@/lib/supabase/client";
import {
  getMapLink, getPreparationStatus, getWebUrl, parseClockInput, placeCategoryLabels, preparationLabels, readBookingAttachment,
  readQrImage, readTripItemDetails, summarizeTripItem, writeTripItemDetails, type PreparationStatus, type TripItemDetails,
} from "@/lib/trip-item-details";
import type { Trip, TripItem, TripItemSummary } from "@/lib/types";
import styles from "./trip-workspace.module.css";

type ItemDialog =
  | { mode: "create"; kind: TripItem["kind"]; date?: string }
  | { mode: "view" | "edit"; itemId: string };

const tripSections = [
  { href: "#trip-preparation", label: "여행 준비", icon: ClipboardList },
  { href: "#trip-places", label: "저장한 장소", icon: MapPin },
  { href: "#trip-itinerary", label: "날짜별 일정", icon: CalendarDays },
];

const itemFields = "id,trip_id,user_id,kind,title,address,done,item_date";
const listLoadTimeout = 15000;
const detailLoadTimeout = 120000;

function outsideTripDates(date: string, trip: Trip): boolean {
  const earliest = getEarliestItineraryDate(trip.start_date);
  return Boolean(date && ((earliest && date < earliest) || (trip.end_date && date > trip.end_date)));
}

export default function Dashboard({ initialTrips, email }: { initialTrips: Trip[]; email: string }) {
  const [trips, setTrips] = useState(initialTrips);
  const [selected, setSelected] = useState<string | null>(initialTrips[0]?.id ?? null);
  const [items, setItems] = useState<TripItemSummary[]>([]);
  const [loadedTripId, setLoadedTripId] = useState<string | null>(null);
  const [itemsLoadError, setItemsLoadError] = useState("");
  const [itemsReload, setItemsReload] = useState(0);
  const [modal, setModal] = useState(false);
  const [itemDialog, setItemDialog] = useState<ItemDialog | null>(null);
  const [itemDetails, setItemDetails] = useState<TripItem | null>(null);
  const [detailReload, setDetailReload] = useState(0);
  const [itemIssue, setItemIssue] = useState("");
  const [itineraryDateFilter, setItineraryDateFilter] = useState<string | null>(null);
  const [itemAction, setItemAction] = useState<"delete" | "status" | null>(null);
  const preparationAddButton = useRef<HTMLButtonElement>(null);
  const placeAddButton = useRef<HTMLButtonElement>(null);
  const itineraryAddButton = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNoticeState] = useState<{ text: string } | null>(null);
  const active = trips.find(t => t.id === selected) ?? null;
  const dialogItemId = itemDialog && itemDialog.mode !== "create" ? itemDialog.itemId : null;
  const dialogSummary = items.find(item => item.id === dialogItemId);
  const dialogItem = itemDetails?.id === dialogItemId ? itemDetails : null;
  const itemKind = itemDialog?.mode === "create" ? itemDialog.kind : dialogSummary?.kind;
  const editingItem = itemDialog?.mode === "edit" ? dialogItem : undefined;
  const existingDetails = useMemo(() => editingItem ? readTripItemDetails(editingItem.detail) : null, [editingItem]);
  const editingDate = editingItem?.item_date;
  const earliest = getEarliestItineraryDate(active?.start_date ?? null);
  const minItemDate = earliest && editingDate && editingDate < earliest ? editingDate : earliest;
  const maxItemDate = active?.end_date && editingDate && editingDate > active.end_date ? editingDate : active?.end_date;
  const [supabase] = useState(createClient);

  function setNotice(message: string) {
    setNoticeState(message ? { text: message } : null);
  }

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNoticeState(null), 4200);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  async function createTrip(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); const fd = new FormData(e.currentTarget);
    const startDate = String(fd.get("start_date") || "") || null;
    const endDate = String(fd.get("end_date") || "") || null;
    if (startDate && endDate && endDate < startDate) { setNotice("돌아오는 날은 출발일보다 빠를 수 없어요."); setBusy(false); return; }
    const row = { title: String(fd.get("title")), destination: String(fd.get("destination")), start_date: startDate, end_date: endDate, note: "" };
    const { data, error } = await supabase.from("trips").insert(row).select().single();
    if (error) setNotice(error.message); else { setTrips(prev => [...prev, data].sort((a,b)=>(a.start_date ?? "").localeCompare(b.start_date ?? ""))); openTrip(data); setModal(false); setNotice("새 여행을 만들었어요."); }
    setBusy(false);
  }
  function openTrip(trip: Trip | null) {
    setNotice("");
    const tripId = trip?.id ?? null;
    setLoadedTripId(null);
    setItemsLoadError("");
    if (tripId === selected) {
      setItemsReload(version => version + 1);
    } else {
      setSelected(tripId);
      setItems([]);
      setItineraryDateFilter(null);
    }
    const { hash, pathname, search } = window.location;
    if (tripSections.some(section => section.href === hash)) {
      window.history.replaceState(window.history.state, "", pathname + search);
    }
    window.scrollTo(0, 0);
  }
  async function saveTrip(patch: Pick<Trip, "title" | "destination" | "start_date" | "end_date" | "note">) {
    if (!active) return false;
    try {
      const { data, error } = await supabase.from("trips").update(patch).eq("id", active.id).select().single();
      if (error || !data) return false;
      setTrips(prev => prev.map(trip => trip.id === data.id ? data : trip));
      setNotice("변경사항을 저장했어요.");
      return true;
    } catch {
      return false;
    }
  }
  function showItemDialog(next: ItemDialog | null) {
    setNotice("");
    setItemIssue("");
    if (!next) setItemDetails(null);
    setItemDialog(next);
  }

  function dismissItemDialog() {
    if (editingItem) showItemDialog({ mode: "view", itemId: editingItem.id });
    else showItemDialog(null);
  }

  function viewItem(itemId: string) {
    setItemDetails(null);
    showItemDialog({ mode: "view", itemId });
  }

  function addItem(kind: "checklist" | "place") {
    if (active) showItemDialog({ mode: "create", kind });
  }

  function addItinerary(date: string | null) {
    if (!active) return;
    const initialDate = date !== null && !outsideTripDates(date, active) ? date : active.start_date ?? "";
    showItemDialog({ kind: "itinerary", mode: "create", date: initialDate });
  }

  async function saveItem(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!active || !itemKind || busy || itemDialog?.mode === "view") return;
    setItemIssue("");
    const fd = new FormData(e.currentTarget);
    const title = String(fd.get("title") ?? "").trim();
    let address = String(fd.get("address") ?? "").trim();
    const itemDate = itemKind === "itinerary" ? String(fd.get("item_date") ?? "") || null : editingItem?.item_date ?? null;
    if (!title) {
      setItemIssue("이름을 입력해 주세요.");
      return;
    }
    if (itemKind === "itinerary" && itemDate && itemDate !== editingDate && outsideTripDates(itemDate, active)) {
      setItemIssue("여행 기간이나 출발 전날을 일정 날짜로 선택해 주세요.");
      return;
    }

    setBusy(true);
    try {
      const details: TripItemDetails = { ...existingDetails, text: String(fd.get("detail") ?? "").trim() };
      let done = editingItem?.done ?? false;
      if (itemKind === "itinerary") {
        const startTime = String(fd.get("start_time") ?? "").trim();
        const endTime = String(fd.get("end_time") ?? "").trim();
        details.startTime = parseClockInput(startTime);
        details.endTime = parseClockInput(endTime);
        if ((startTime && !details.startTime) || (endTime && !details.endTime)) {
          throw new Error("시간은 0930 또는 09:30처럼 24시간제로 입력해 주세요.");
        }
        if (details.endTime && !details.startTime) throw new Error("종료 시간을 입력하려면 시작 시간도 선택해 주세요.");
        const file = fd.get("qr_image");
        if (fd.has("remove_qr")) details.qrImage = undefined;
        if (file instanceof File && file.size) details.qrImage = await readQrImage(file);
      } else if (itemKind === "checklist") {
        const sourceUrl = getWebUrl(address);
        if (address && !sourceUrl) throw new Error("예약·참고 링크는 http:// 또는 https://로 시작하는 주소를 입력해 주세요.");
        address = sourceUrl ?? "";
        const status = fd.get("preparation_status");
        done = status === "done";
        details.preparationStatus = status === "in_progress" ? status : undefined;
        const file = fd.get("booking_attachment");
        if (fd.has("remove_attachment")) details.attachment = undefined;
        if (file instanceof File && file.size) details.attachment = await readBookingAttachment(file);
      } else {
        const category = fd.get("place_category");
        details.placeCategory = category === "food" || category === "sightseeing" ? category : undefined;
      }

      const row = { title, address: address || null, detail: writeTripItemDetails(details), item_date: itemDate, done };
      const table = supabase.from("trip_items");
      const request = editingItem
        ? table.update(row).eq("id", editingItem.id).eq("trip_id", active.id).eq("kind", itemKind)
        : table.insert({ ...row, trip_id: active.id, kind: itemKind });
      const { data, error } = await request.select(itemFields + ",detail").single<TripItem>();
      if (error) {
        setItemIssue(error.message);
        return;
      }

      const summary = summarizeTripItem(data);
      setItems(prev => editingItem ? prev.map(item => item.id === data.id ? summary : item) : [...prev, summary]);
      if (itemKind === "itinerary") {
        setItineraryDateFilter(date => date === null ? null : data.item_date ?? "");
      }
      if (editingItem) {
        setItemDetails(data);
        showItemDialog({ mode: "view", itemId: data.id });
      } else {
        showItemDialog(null);
        setNotice(itemKind === "itinerary" ? "일정을 저장했어요." : itemKind === "place" ? "장소와 주소를 저장했어요." : "항목을 저장했어요.");
      }
    } catch (error) {
      setItemIssue(error instanceof Error ? error.message : "항목을 저장하지 못했어요.");
    } finally {
      setBusy(false);
    }
  }

  async function removeItem(item: TripItem) {
    if (itemAction) return;
    setItemIssue("");
    setItemAction("delete");
    try {
      const { error } = await supabase.from("trip_items").delete()
        .eq("id", item.id).eq("trip_id", item.trip_id).eq("kind", item.kind).select("id").single();
      if (error) {
        setItemIssue(error.message);
        return;
      }
      setItems(prev => prev.filter(existing => existing.id !== item.id));
      showItemDialog(null);
      setNotice(item.kind === "itinerary" ? "일정을 삭제했어요." : "항목을 삭제했어요.");
    } catch {
      setItemIssue("항목을 삭제하지 못했어요.");
    } finally {
      setItemAction(null);
    }
  }

  async function setItemStatus(item: TripItem, status?: PreparationStatus) {
    if (itemAction) return;
    setNotice("");
    setItemIssue("");
    setItemAction("status");
    try {
      const patch = status ? {
        done: status === "done",
        detail: writeTripItemDetails({
          ...readTripItemDetails(item.detail),
          preparationStatus: status === "in_progress" ? status : undefined,
        }),
      } : { done: !item.done };
      const { data, error } = await supabase.from("trip_items").update(patch)
        .eq("id", item.id).eq("trip_id", item.trip_id).eq("kind", item.kind).select(itemFields + ",detail").single<TripItem>();
      if (error) setItemIssue(error.message);
      else {
        setItemDetails(data);
        const summary = summarizeTripItem(data);
        setItems(prev => prev.map(existing => existing.id === data.id ? summary : existing));
        setNotice("상태를 저장했어요.");
      }
    } catch {
      setItemIssue("상태를 변경하지 못했어요.");
    } finally {
      setItemAction(null);
    }
  }
  async function removeTrip() { if(!active || !window.confirm(`“${active.title}” 여행을 삭제할까요?`))return; const {error}=await supabase.from("trips").delete().eq("id",active.id); if(error)setNotice(error.message);else{const next=trips.filter(t=>t.id!==active.id);setTrips(next);openTrip(next[0] ?? null);setNotice("여행을 삭제했어요.");} }
  async function signOut() { await supabase.auth.signOut(); window.location.assign("/login"); }
  const checklist = items.filter(i=>i.kind==="checklist");
  const places = items.filter(i => i.kind === "place");
  const routeAddresses = places.map(i => i.address?.trim()).filter((address): address is string => Boolean(address && !getMapLink(address)));
  const routeUrl = routeAddresses.length >= 2
    ? `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", origin: routeAddresses[0], destination: routeAddresses[routeAddresses.length - 1], ...(routeAddresses.length > 2 ? { waypoints: routeAddresses.slice(1, -1).join("|") } : {}) }).toString()}`
    : null;
  const itemsLoading = Boolean(active && loadedTripId !== active.id);
  const itemAddButton = itemKind === "checklist" ? preparationAddButton : itemKind === "place" ? placeAddButton : itineraryAddButton;
  useEffect(() => {
    if (!selected) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(listLoadTimeout)]);
    supabase.from("trip_items").select(itemFields + ",list_metadata").eq("trip_id", selected).order("created_at")
      .abortSignal(signal).returns<TripItemSummary[]>()
      .then(({ data, error }) => {
        if (controller.signal.aborted) return;
        setItems(data ?? []);
        setLoadedTripId(selected);
        if (error) setItemsLoadError("여행 항목을 불러오지 못했어요. 다시 시도해 주세요.");
      });
    return () => controller.abort();
  }, [selected, itemsReload, supabase]);

  useEffect(() => {
    if (!dialogItemId || !selected) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(detailLoadTimeout)]);
    supabase.from("trip_items").select(itemFields + ",detail").eq("id", dialogItemId).eq("trip_id", selected)
      .abortSignal(signal).single<TripItem>()
      .then(({ data, error }) => {
        if (controller.signal.aborted) return;
        if (error) setItemIssue("상세 정보를 불러오지 못했어요.");
        else setItemDetails(data);
      });
    return () => controller.abort();
  }, [dialogItemId, detailReload, selected, supabase]);
  return <div className={"dashboard-shell " + styles.shell}>
    <aside className={"sidebar " + styles.sidebar}>
      <div className="brand"><span className="brand-icon"><Compass size={19} aria-hidden="true"/></span> tripnote</div>
      <div className={styles.sidebarHeading}>
        <h2>나의 여행</h2>
        <button type="button" className={styles.sidebarAdd} onClick={() => setModal(true)}>
          <Plus size={15} aria-hidden="true"/> 여행 추가
        </button>
      </div>
      <nav className={"trip-nav-list " + styles.tripList} aria-label="여행 목록">
        {trips.map(trip => <button key={trip.id} type="button"
          className={"trip-nav " + (selected === trip.id ? "active" : "")}
          aria-pressed={selected === trip.id} onClick={() => openTrip(trip)}>
          <span className="trip-nav-text">
            <strong>{trip.title}</strong>
            {trip.destination && <small>{trip.destination}</small>}
          </span>
          {selected === trip.id && <ChevronRight size={15} aria-hidden="true"/>}
        </button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="user-avatar" aria-hidden="true">{email.slice(0, 1).toUpperCase()}</div>
        <div className="user-meta"><strong>{email.split("@")[0]}</strong><Link className={styles.passwordLink} href={PASSWORD_PAGE}>비밀번호 변경</Link></div>
        <button className="logout-link" type="button" onClick={signOut}>로그아웃</button>
      </div>
    </aside>

    <main className={"workspace " + styles.workspace}>
      <header className={styles.toolbar} data-active={Boolean(active)}>
        <div className={styles.mobileControls}>
          {active ? <>
            <select className={styles.tripSelect} aria-label="여행 선택" value={active.id} onChange={event => {
              const trip = trips.find(candidate => candidate.id === event.target.value);
              if (trip) openTrip(trip);
            }}>
              {trips.map(trip => <option key={trip.id} value={trip.id}>{trip.title}</option>)}
            </select>
            <button className={styles.mobileAdd} type="button" onClick={() => setModal(true)}>
              <Plus size={15} aria-hidden="true"/> 여행 추가
            </button>
          </> : <span className={styles.mobileBrand}><Compass size={19} aria-hidden="true"/> tripnote</span>}
          <div className={styles.mobileAccount}>
            <Link className={styles.mobileLogout} href={PASSWORD_PAGE} aria-label="비밀번호 변경" title="비밀번호 변경">
              <KeyRound size={16} aria-hidden="true"/>
            </Link>
            <button className={styles.mobileLogout} type="button" aria-label="로그아웃" title="로그아웃" onClick={signOut}>
              <LogOut size={17} aria-hidden="true"/>
            </button>
          </div>
        </div>
        {active && !itemsLoadError && <nav className={styles.sectionNav} aria-label="여행 섹션">
          {tripSections.map(({ href, label, icon: Icon }) => <a key={href} href={href}>
            <Icon size={15} aria-hidden="true"/>{label}
          </a>)}
        </nav>}
      </header>

      <div className={styles.content}>
        {active ? <article className={styles.tripPage} key={active.id} aria-labelledby="active-trip-title">
          <header className={styles.intro}>
            <div>
              <h1 id="active-trip-title" className={styles.title}>{active.title}</h1>
              {active.destination && <p className={styles.destination}>{active.destination}</p>}
            </div>
            <p className={styles.period}>
              <CalendarDays size={16} aria-hidden="true"/>
              <span>
                <strong>여행 기간</strong>
                <span>{active.start_date || active.end_date ? <>
                  {active.start_date ? <time dateTime={active.start_date}>{active.start_date.replaceAll("-", ".")}</time> : "출발일 미정"}
                  {" – "}
                  {active.end_date ? <time dateTime={active.end_date}>{active.end_date.replaceAll("-", ".")}</time> : "귀국일 미정"}
                </> : "날짜 미정"}</span>
              </span>
            </p>
          </header>

          <TripEditor trip={active} onSave={saveTrip} onDelete={removeTrip}/>

          {itemsLoadError ? <div className="detail-section">
            <p className="item-dialog-error" role="alert">{itemsLoadError}</p>
            <button className="outline-button" type="button" onClick={() => openTrip(active)}>다시 시도</button>
          </div> : <>
          <section className={styles.preparations} aria-labelledby="trip-preparations-title">
            <h2 className={styles.sectionTitle} id="trip-preparations-title">준비물</h2>
            <div className={styles.preparationGrid}>
              <Preparation items={checklist} loading={itemsLoading} addButtonRef={preparationAddButton}
                onAdd={() => addItem("checklist")} onView={viewItem}/>
              <SavedPlaces items={places} loading={itemsLoading} routeUrl={routeUrl} addButtonRef={placeAddButton}
                onAdd={() => addItem("place")} onView={viewItem}/>
            </div>
          </section>

          <Itinerary items={items} startDate={active.start_date} loading={itemsLoading}
            dateFilter={itineraryDateFilter} onDateFilter={setItineraryDateFilter}
            addButtonRef={itineraryAddButton} onAdd={addItinerary} onView={viewItem}/>
          </>}
        </article> : <section className={styles.empty}>
          <h1>첫 여행을 만들어 볼까요?</h1>
          <p>목적지와 날짜를 입력하고 준비물과 일정을 기록하세요.</p>
          <button type="button" className="primary-button compact" onClick={() => setModal(true)}>
            <Plus size={16} aria-hidden="true"/> 첫 여행 만들기
          </button>
        </section>}
      </div>
    </main>
  {modal&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(false)}}><form role="dialog" aria-modal="true" aria-labelledby="new-trip-title" className="trip-modal" onSubmit={createTrip}><button type="button" className="modal-close" aria-label="닫기" onClick={()=>setModal(false)}><X size={18}/></button><div className="modal-icon">✈</div><span className="eyebrow">NEW JOURNEY</span><h2 id="new-trip-title">어디로 떠나볼까요?</h2><p>여행의 기본 정보를 입력하면 나만의 노트가 만들어져요.</p><label>여행 이름<input name="title" required placeholder="예: 홍콩의 주말"/></label><label>목적지<input name="destination" placeholder="예: 홍콩"/></label><div className="date-fields"><label>출발일<input name="start_date" type="date"/></label><label>돌아오는 날<input name="end_date" type="date"/></label></div><button className="primary-button" disabled={busy}>{busy?"만드는 중…":"여행 노트 만들기"}<ArrowRight size={17}/></button></form></div>}
  {itemDialog && itemKind && <TripItemDialog locked={busy || itemAction !== null}
    onDismiss={dismissItemDialog} fallbackFocus={itemAddButton}>
    {itemDialog.mode === "view"
      ? dialogItem ? <TripItemDetailsView item={dialogItem} startDate={active?.start_date ?? null} action={itemAction} message={itemIssue}
        statusMessage={notice?.text ?? ""}
        onClose={dismissItemDialog} onEdit={() => showItemDialog({ mode: "edit", itemId: dialogItem.id })}
        onDelete={() => removeItem(dialogItem)} onSetStatus={status => setItemStatus(dialogItem, status)}/>
        : <div className="trip-modal itinerary-detail">
          <button className="modal-close" type="button" aria-label="상세 닫기" onClick={dismissItemDialog}><X size={18}/></button>
          <h2 id="item-dialog-title">{dialogSummary?.title}</h2>
          {itemIssue ? <>
            <p className="item-dialog-error" role="alert">{itemIssue}</p>
            <button className="outline-button" type="button" onClick={() => {
              setItemIssue("");
              setDetailReload(version => version + 1);
            }}>다시 시도</button>
          </> : <p role="status">상세 정보를 불러오는 중이에요.</p>}
        </div>
      : <form className="trip-modal item-modal" onSubmit={saveItem}>
        <button type="button" className="modal-close" aria-label={editingItem ? "수정 취소" : "닫기"} disabled={busy} onClick={dismissItemDialog}><X size={18}/></button>
        <h2 id="item-dialog-title">{(itemKind === "place" ? "장소" : itemKind === "itinerary" ? "일정" : "준비 항목") + (editingItem ? " 수정" : " 추가")}</h2>
        <label>{itemKind === "checklist" ? "준비 항목 이름" : itemKind === "itinerary" ? "일정 이름" : "장소 이름"}
          <input name="title" required maxLength={200} autoFocus data-dialog-focus defaultValue={editingItem?.title}
            placeholder={itemKind === "place" ? "예: 가보고 싶은 카페" : itemKind === "itinerary" ? "예: 전망대 방문" : "예: 숙소 예약"}/>
        </label>

        {itemKind === "itinerary" && <>
          <label>날짜
            <input name="item_date" type="date" min={minItemDate ?? undefined} max={maxItemDate ?? undefined}
              defaultValue={itemDialog.mode === "create" ? itemDialog.date : editingDate ?? ""}/>
            {active?.start_date && <small className="field-hint">출발 전날을 선택하면 0일차에 표시돼요.</small>}
          </label>
          <div className="date-fields">
            <label>시작 시간 <input name="start_time" inputMode="numeric" maxLength={5} placeholder="09:30 또는 0930" defaultValue={existingDetails?.startTime}/></label>
            <label>종료 시간 <input name="end_time" inputMode="numeric" maxLength={5} placeholder="14:00 또는 1400" defaultValue={existingDetails?.endTime}/></label>
          </div>
        </>}
        {itemKind === "place" && <label>분류
          <select name="place_category" defaultValue={existingDetails?.placeCategory ?? "uncategorized"}>
            {Object.entries(placeCategoryLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>}
        {itemKind === "checklist" && <label>상태
          <select name="preparation_status" defaultValue={editingItem ? getPreparationStatus(editingItem) : "todo"}>
            {Object.entries(preparationLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>}

        <label>{itemKind === "itinerary" ? "일정 메모" : "메모"}
          <textarea name="detail" rows={3} defaultValue={existingDetails?.text}/>
        </label>
        <label>{itemKind === "checklist" ? "예약·참고 링크" : "주소 또는 지도 링크"}
          <input name="address" type={itemKind === "checklist" ? "url" : "text"} defaultValue={editingItem?.address ?? ""}
            placeholder={itemKind === "checklist" ? "https://..." : "도로명 주소 또는 지도 공유 링크"}/>
        </label>
        {itemKind === "itinerary" && <>
          <label>예약 QR 이미지
            <input name="qr_image" type="file" accept="image/png,image/jpeg,image/webp" aria-describedby="qr-file-hint" disabled={busy}/>
            <small id="qr-file-hint" className="field-hint">PNG, JPG, WebP · 최대 1MB</small>
          </label>
          {existingDetails?.qrImage && <label className="remove-qr"><input type="checkbox" name="remove_qr"/> 기존 예약 QR 지우기</label>}
        </>}
        {itemKind === "checklist" && <>
          <label>첨부 파일
            <input name="booking_attachment" type="file" accept="application/pdf,image/png,image/jpeg,image/webp"
              aria-describedby="booking-file-hint" disabled={busy}/>
            <small id="booking-file-hint" className="field-hint">PDF, PNG, JPG, WebP · 최대 1MB</small>
          </label>
          {existingDetails?.attachment && <label className="remove-qr">
            <input type="checkbox" name="remove_attachment"/> 기존 첨부 지우기
            <span className="existing-attachment">{existingDetails.attachment.name}</span>
          </label>}
        </>}
        {itemIssue && <p className="item-dialog-error" role="alert">{itemIssue}</p>}
        <button className="primary-button" disabled={busy}>{busy ? "저장 중…" : "저장하기"}<ArrowRight size={17}/></button>
      </form>}
  </TripItemDialog>}
  {notice && itemDialog?.mode !== "view" && <div className="toast">
    <span role="status">{notice.text}</span><button type="button" aria-label="알림 닫기" onClick={() => setNotice("")}><X size={14}/></button>
  </div>}
  </div>;
}
