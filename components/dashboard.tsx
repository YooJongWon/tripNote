"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { ArrowDownRight, ArrowRight, CalendarDays, Check, ChevronRight, Compass, MapPin, Plus, Sparkles, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Trip, TripItem } from "@/lib/types";

export default function Dashboard({ initialTrips, email }: { initialTrips: Trip[]; email: string }) {
  const [trips, setTrips] = useState(initialTrips);
  const [selected, setSelected] = useState<string | null>(initialTrips[0]?.id ?? null);
  const [items, setItems] = useState<TripItem[]>([]);
  const [modal, setModal] = useState(false);
  const [itemDialog, setItemDialog] = useState<TripItem["kind"] | null>(null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const active = trips.find(t => t.id === selected) ?? null;
  const filtered = useMemo(() => trips.filter(t => `${t.title} ${t.destination}`.toLowerCase().includes(query.toLowerCase())), [trips, query]);
  const [supabase] = useState(createClient);

  async function createTrip(e: FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true); const fd = new FormData(e.currentTarget);
    const startDate = String(fd.get("start_date") || "") || null;
    const endDate = String(fd.get("end_date") || "") || null;
    if (startDate && endDate && endDate < startDate) { setNotice("돌아오는 날은 출발일보다 빠를 수 없어요."); setBusy(false); return; }
    const row = { title: String(fd.get("title")), destination: String(fd.get("destination")), start_date: startDate, end_date: endDate, note: "" };
    const { data, error } = await supabase.from("trips").insert(row).select().single();
    if (error) setNotice(error.message); else { setTrips(prev => [...prev, data].sort((a,b)=>(a.start_date ?? "").localeCompare(b.start_date ?? ""))); setSelected(data.id); setItems([]); setModal(false); setNotice("새 여행을 만들었어요."); }
    setBusy(false);
  }
  async function openTrip(trip: Trip) {
    setSelected(trip.id); setNotice("");
    const { data, error } = await supabase.from("trip_items").select("*").eq("trip_id", trip.id).order("created_at");
    if (error) setItems([]); else setItems(data ?? []);
  }
  async function saveTrip(patch: Partial<Trip>) {
    if (!active) return;
    const startDate = patch.start_date === undefined ? active.start_date : patch.start_date;
    const endDate = patch.end_date === undefined ? active.end_date : patch.end_date;
    if (startDate && endDate && endDate < startDate) { setNotice("돌아오는 날은 출발일보다 빠를 수 없어요."); return; }
    const { data, error } = await supabase.from("trips").update(patch).eq("id", active.id).select().single();
    if (error) setNotice(error.message); else { setTrips(prev=>prev.map(t=>t.id===data.id?data:t)); setNotice("변경사항을 저장했어요."); }
  }
  function addItem(kind: TripItem["kind"]) {
    if (active) setItemDialog(kind);
  }
  async function saveItem(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!active || !itemDialog) return;
    setBusy(true);
    const fd = new FormData(e.currentTarget);
    const title = String(fd.get("title") ?? "").trim();
    const address = String(fd.get("address") ?? "").trim();
    const detail = String(fd.get("detail") ?? "").trim();
    const itemDate = String(fd.get("item_date") ?? "") || null;
    if (itemDialog === "itinerary" && itemDate && ((active.start_date && itemDate < active.start_date) || (active.end_date && itemDate > active.end_date))) {
      setNotice("일정 날짜는 여행 기간 안에서 선택해 주세요.");
      setBusy(false);
      return;
    }
    const { data, error } = await supabase.from("trip_items").insert({
      trip_id: active.id,
      kind: itemDialog,
      title,
      address: itemDialog === "place" ? address : null,
      detail,
      item_date: itemDialog === "itinerary" ? itemDate : null,
      done: false,
    }).select().single();
    if (error) setNotice(error.message);
    else {
      setItems(prev => [...prev, data]);
      setItemDialog(null);
      setNotice(itemDialog === "place" ? "장소와 주소를 저장했어요." : "항목을 저장했어요.");
    }
    setBusy(false);
  }
  async function toggleItem(item: TripItem) { const { data, error }=await supabase.from("trip_items").update({done:!item.done}).eq("id",item.id).select().single(); if(error)setNotice(error.message);else setItems(prev=>prev.map(i=>i.id===data.id?data:i)); }
  async function removeTrip() { if(!active || !window.confirm(`“${active.title}” 여행을 삭제할까요?`))return; const {error}=await supabase.from("trips").delete().eq("id",active.id); if(error)setNotice(error.message);else{const next=trips.filter(t=>t.id!==active.id);setTrips(next);setSelected(next[0]?.id??null);setItems([]);setNotice("여행을 삭제했어요.");} }
  async function signOut() { await supabase.auth.signOut(); window.location.assign("/login"); }
  const days = active?.start_date && active?.end_date ? Math.max(1, Math.round((new Date(active.end_date).getTime()-new Date(active.start_date).getTime())/86400000)+1) : 0;
  const checklist = items.filter(i=>i.kind==="checklist");
  const places = items.filter(i => i.kind === "place");
  const routeAddresses = places.map(i => i.address?.trim()).filter((address): address is string => Boolean(address));
  const routeUrl = routeAddresses.length >= 2
    ? `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", origin: routeAddresses[0], destination: routeAddresses[routeAddresses.length - 1], ...(routeAddresses.length > 2 ? { waypoints: routeAddresses.slice(1, -1).join("|") } : {}) }).toString()}`
    : null;
  useEffect(() => {
    if (!selected) { setItems([]); return; }
    let cancelled = false;
    supabase.from("trip_items").select("*").eq("trip_id", selected).order("created_at")
      .then(({ data }) => { if (!cancelled) setItems(data ?? []); });
    return () => { cancelled = true; };
  }, [selected, supabase]);
  return <main className="dashboard-shell"><aside className="sidebar"><div className="brand"><span className="brand-icon"><Compass size={19}/></span> tripnote</div><div className="side-label">MY SPACE</div><button className="nav-current"><span className="nav-dot"/>여행 노트</button><button className="new-trip-side" aria-label="새 여행 만들기" onClick={()=>setModal(true)}><Plus size={16}/> 새 여행 만들기</button><div className="side-divider"/><div className="side-label trip-label">MY TRIPS <span>{trips.length.toString().padStart(2,"0")}</span></div><div className="trip-nav-list">{trips.map(t=><button key={t.id} aria-label={`${t.title}, ${t.destination||"목적지 미정"}`} aria-pressed={selected===t.id} className={`trip-nav ${selected===t.id?"active":""}`} onClick={()=>openTrip(t)}><span className="trip-nav-emoji">{t.destination.includes("홍콩")?"🇭🇰":"✦"}</span><span className="trip-nav-text"><strong>{t.title}</strong><small>{t.destination||"목적지 미정"}</small></span>{selected===t.id&&<ChevronRight size={15}/>}</button>)}</div><div className="sidebar-bottom"><div className="user-avatar">{email.slice(0,1).toUpperCase()}</div><div className="user-meta"><strong>{email.split("@")[0]}</strong><small>내 여행 계정</small></div><button className="logout-link" onClick={signOut}>로그아웃</button></div></aside>
  <section className="workspace"><header className="topbar"><div className="breadcrumb">내 공간 <ChevronRight size={14}/> 여행 노트</div><div className="topbar-right"><span className="save-state"><span/> 저장 상태는 항목별로 반영돼요</span><button className="avatar-small" aria-label={`${email} 계정`}>{email.slice(0,1).toUpperCase()}</button></div></header>
  <div className="content-wrap"><div className="welcome-row"><div><div className="eyebrow"><Sparkles size={14}/> YOUR PERSONAL TRAVEL SPACE</div><h1>여행을 계획하는 시간도<br/><em>여행의 일부니까.</em></h1><p className="welcome-sub">설레는 순간부터 돌아온 뒤의 기록까지, 여행을 한곳에 담아보세요.</p></div><div className="welcome-doodle">✳</div></div>
  <div className="section-heading"><div><span className="eyebrow">YOUR JOURNEYS</span><h2>나의 여행 <span>{trips.length}</span></h2></div><button className="outline-button" onClick={()=>setModal(true)}><Plus size={16}/> 여행 추가</button></div>
  {trips.length>0?<div className="trip-grid">{filtered.map((trip,index)=><button key={trip.id} className={`trip-card card-${index%3} ${active?.id===trip.id?"selected":""}`} onClick={()=>openTrip(trip)}><div className="trip-card-head"><span className="trip-flag">{trip.destination.includes("홍콩")?"🇭🇰":"✈️"}</span><ArrowDownRight size={18}/></div><div className="trip-card-copy"><span className="card-destination">{trip.destination||"DESTINATION TBD"}</span><strong>{trip.title}</strong><span className="card-date"><CalendarDays size={14}/>{trip.start_date?`${trip.start_date.replaceAll("-",".")} — ${trip.end_date?.replaceAll("-",".")??""}`:"날짜를 정해보세요"}</span></div><div className="trip-card-footer"><span>{days&&trip.id===active?.id?`${days}일 여행`:"여행 노트 열기"}</span><span className="card-arrow"><ArrowRight size={15}/></span></div></button>)}<button className="add-trip-card" onClick={()=>setModal(true)}><span className="add-trip-icon"><Plus size={20}/></span><strong>새로운 여행</strong><span>다음 목적지를 기록해 보세요</span></button></div>:<div className="empty-state"><div className="empty-icon">✈</div><h3>첫 여행을 만들어 볼까요?</h3><p>목적지와 날짜를 입력하고 나만의 여행 페이지를 시작해 보세요.</p><button className="primary-button compact" onClick={()=>setModal(true)}><Plus size={16}/> 첫 여행 만들기</button></div>}
  {active&&<section className="detail-panel"><div className="detail-title-row"><div><span className="eyebrow">TRIP WORKSPACE</span><h2>{active.title} <span>{active.destination}</span></h2></div><button className="text-danger" onClick={removeTrip}><X size={15}/> 여행 삭제</button></div><div className="trip-editor"><label>여행 이름<input value={active.title} onChange={e=>setTrips(prev=>prev.map(t=>t.id===active.id?{...t,title:e.target.value}:t))} onBlur={e=>saveTrip({title:e.target.value})}/></label><label>목적지<input value={active.destination} onChange={e=>setTrips(prev=>prev.map(t=>t.id===active.id?{...t,destination:e.target.value}:t))} onBlur={e=>saveTrip({destination:e.target.value})}/></label><label>출발일<input type="date" max={active.end_date??undefined} value={active.start_date??""} onChange={e=>saveTrip({start_date:e.target.value||null})}/></label><label>돌아오는 날<input type="date" min={active.start_date??undefined} value={active.end_date??""} onChange={e=>saveTrip({end_date:e.target.value||null})}/></label><label className="wide-label">여행 메모<textarea rows={2} value={active.note??""} placeholder="이번 여행에서 기대하는 것들을 적어보세요" onChange={e=>setTrips(prev=>prev.map(t=>t.id===active.id?{...t,note:e.target.value}:t))} onBlur={e=>saveTrip({note:e.target.value})}/></label></div>
  <div className="detail-columns"><div className="detail-section"><div className="detail-section-title"><div><span className="mini-icon peach">✓</span><div><h3>떠나기 전 체크</h3><small>{checklist.filter(i=>i.done).length} / {checklist.length} 완료</small></div></div><button className="add-inline" onClick={()=>addItem("checklist")}><Plus size={15}/> 항목 추가</button></div>{checklist.length?checklist.map(item=><button key={item.id} aria-pressed={item.done} className="check-row" onClick={()=>toggleItem(item)}><span className={`check-box ${item.done?"checked":""}`}>{item.done&&<Check size={13}/>}</span><span className={item.done?"done":""}>{item.title}</span></button>):<p className="subtle-empty">준비물을 하나씩 추가해 보세요.</p>}</div><div className="detail-section"><div className="detail-section-title"><div><span className="mini-icon mint"><MapPin size={15}/></span><div><h3>가보고 싶은 곳</h3><small>맛집 · 관광지 · 주소를 입력하면 경로를 만들 수 있어요</small></div></div><div className="detail-actions">{routeUrl&&<a className="route-link" href={routeUrl} target="_blank" rel="noreferrer">경로 보기</a>}<button className="add-inline" onClick={()=>addItem("place")}><Plus size={15}/> 장소 추가</button></div></div>{places.length?places.map(i=><div className="place-row" key={i.id}><span className="place-pin"><MapPin size={14}/></span><div className="place-copy"><strong>{i.title}</strong><small>{i.detail||"메모 없음"}</small>{i.address&&<a className="place-address" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(i.address)}`} target="_blank" rel="noreferrer">{i.address} · 지도에서 보기</a>}</div><button aria-pressed={i.done} onClick={()=>toggleItem(i)} className="visit-toggle">{i.done?"방문 완료":"예정"}</button></div>):<p className="subtle-empty">저장해 둔 장소가 아직 없어요.</p>}</div>
  <div className="detail-section itinerary-section"><div className="detail-section-title"><div><span className="mini-icon sky">◷</span><div><h3>날짜별 일정</h3><small>여행의 하루를 계획해 보세요</small></div></div><button className="add-inline" onClick={()=>addItem("itinerary")}><Plus size={15}/> 일정 추가</button></div>{items.filter(i=>i.kind==="itinerary").length?items.filter(i=>i.kind==="itinerary").sort((a,b)=>(a.item_date??"").localeCompare(b.item_date??"")).map(i=><div className="place-row itinerary-row" key={i.id}><span className="date-chip">{i.item_date?.slice(5).replace("-","/")??"날짜 미정"}</span><div><strong>{i.title}</strong><small>{i.detail||"시간·메모 없음"}</small></div><button aria-pressed={i.done} onClick={()=>toggleItem(i)} className="visit-toggle">{i.done?"완료":"예정"}</button></div>):<p className="subtle-empty">일정을 추가하면 날짜 순서로 표시돼요.</p>}</div></div></section>}
  <footer className="footer-note">made for the moments between destinations <span>✳</span></footer></div></section>
  {modal&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setModal(false)}}><form role="dialog" aria-modal="true" aria-labelledby="new-trip-title" className="trip-modal" onSubmit={createTrip}><button type="button" className="modal-close" aria-label="닫기" onClick={()=>setModal(false)}><X size={18}/></button><div className="modal-icon">✈</div><span className="eyebrow">NEW JOURNEY</span><h2 id="new-trip-title">어디로 떠나볼까요?</h2><p>여행의 기본 정보를 입력하면 나만의 노트가 만들어져요.</p><label>여행 이름<input name="title" required placeholder="예: 홍콩의 주말"/></label><label>목적지<input name="destination" placeholder="예: 홍콩"/></label><div className="date-fields"><label>출발일<input name="start_date" type="date"/></label><label>돌아오는 날<input name="end_date" type="date"/></label></div><button className="primary-button" disabled={busy}>{busy?"만드는 중…":"여행 노트 만들기"}<ArrowRight size={17}/></button></form></div>}
  {itemDialog&&<div className="modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setItemDialog(null)}}><form role="dialog" aria-modal="true" aria-labelledby="item-dialog-title" className="trip-modal item-modal" onSubmit={saveItem}><button type="button" className="modal-close" aria-label="닫기" onClick={()=>setItemDialog(null)}><X size={18}/></button><div className="modal-icon">{itemDialog==="place"?"📍":itemDialog==="itinerary"?"🗓️":"✓"}</div><span className="eyebrow">{itemDialog==="place"?"SAVE A PLACE":itemDialog==="itinerary"?"PLAN A DAY":"TRIP CHECKLIST"}</span><h2 id="item-dialog-title">{itemDialog==="place"?"어디를 가볼까요?":itemDialog==="itinerary"?"일정을 추가해요":"준비할 항목을 추가해요"}</h2><label>{itemDialog==="checklist"?"준비 항목":itemDialog==="itinerary"?"일정 이름":"장소 이름"}<input name="title" required maxLength={200} autoFocus placeholder={itemDialog==="place"?"예: 베이크하우스":itemDialog==="itinerary"?"예: 피크트램 탑승":"예: 여권 확인"}/></label>{itemDialog==="place"&&<label>주소<input name="address" placeholder="예: 2-8 Wellington St, Central, Hong Kong" autoComplete="street-address"/><small className="field-hint">Google Maps에서 찾을 수 있는 도로명 주소를 입력하세요.</small></label>}{itemDialog==="itinerary"&&<label>날짜<input name="item_date" type="date" min={active?.start_date??undefined} max={active?.end_date??undefined} defaultValue={active?.start_date??""}/></label>}{itemDialog!=="checklist"&&<label>{itemDialog==="place"?"메모":"시간·메모"}<textarea name="detail" rows={3} placeholder={itemDialog==="place"?"맛집, 관광지 메모":"예: 17:00 · 예약 확인"}/></label>}<button className="primary-button" disabled={busy}>{busy?"저장 중…":"저장하기"}<ArrowRight size={17}/></button></form></div>}
  {notice&&<div className="toast" role="status" onClick={()=>setNotice("")}>{notice}<button aria-label="알림 닫기"><X size={14}/></button></div>}
  </main>;
}
