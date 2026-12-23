"use client";

import { FormEvent, useState } from "react";
import { ArrowRight, LockKeyhole, Map, Sparkles } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export default function AuthForm() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    if (!configured) { setMessage("Supabase 설정이 필요합니다. .env.local에 프로젝트 URL과 anon key를 입력해 주세요."); setBusy(false); return; }
    const supabase = createClient();
    const result = mode === "login"
      ? await supabase.auth.signInWithPassword({ email, password })
      : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/auth/callback` } });
    if (result.error) setMessage(result.error.message);
    else if (mode === "signup" && !result.data.session) setMessage("가입 확인 메일을 보냈습니다. 메일의 링크를 눌러 가입을 완료해 주세요.");
    else window.location.assign("/");
    setBusy(false);
  }

  return <main className="auth-layout">
    <section className="auth-art">
      <div className="brand"><span className="brand-icon"><Map size={20}/></span> tripnote</div>
      <div className="auth-art-copy"><span className="eyebrow light"><Sparkles size={14}/> YOUR NEXT CHAPTER</span><h1>여행의 모든 순간을<br/>한 페이지에.</h1><p>준비부터 마지막 날까지, 여행의 조각들을<br/>나만의 노트에 담아보세요.</p></div>
      <div className="art-card"><div className="art-card-top"><span>✈</span><span>UPCOMING TRIP</span></div><strong>홍콩의 주말</strong><div className="art-card-bottom">1.14 — 1.17 <span>🇭🇰</span></div><div className="art-squiggle"/></div>
      <span className="art-caption">Make room for a little wonder.</span>
    </section>
    <section className="auth-panel"><div className="auth-box"><div className="mobile-brand"><span className="brand-icon"><Map size={18}/></span> tripnote</div><div className="auth-heading"><span className="eyebrow">WELCOME TO TRIPNOTE</span><h2>{mode === "login" ? "다시 만나요!" : "여행 노트를 시작해요"}</h2><p>{mode === "login" ? "로그인하고 다음 여행을 이어서 계획하세요." : "계정을 만들고 나만의 여행을 기록해 보세요."}</p></div>
      <form onSubmit={submit} className="auth-form"><label>이메일<input required type="email" autoComplete="email" placeholder="hello@example.com" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>비밀번호<input required minLength={6} type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="6자 이상 입력" value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary-button" disabled={busy}>{busy ? "잠시만요…" : mode === "login" ? "로그인" : "계정 만들기"}<ArrowRight size={17}/></button></form>
      {message && <p className="form-message" role="status">{message}</p>}
      <p className="auth-switch">{mode === "login" ? "처음 오셨나요?" : "이미 계정이 있나요?"} <button onClick={()=>{setMode(mode === "login" ? "signup" : "login");setMessage("")}}>{mode === "login" ? "회원가입" : "로그인"}</button></p>
      <div className="auth-secure"><LockKeyhole size={14}/> 내 여행은 나만 볼 수 있어요</div>
    </div></section>
  </main>;
}
