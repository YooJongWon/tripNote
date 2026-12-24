import { Map, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <main className="auth-layout">
    <section className="auth-art">
      <div className="brand"><span className="brand-icon"><Map size={20}/></span> tripnote</div>
      <div className="auth-art-copy"><span className="eyebrow light"><Sparkles size={14}/> YOUR NEXT CHAPTER</span><p className="auth-art-title">여행의 모든 순간을<br/>한 페이지에.</p><p>준비부터 마지막 날까지, 여행의 조각들을<br/>나만의 노트에 담아보세요.</p></div>
      <div className="art-card"><div className="art-card-top"><span>✈</span><span>UPCOMING TRIP</span></div><strong>홍콩의 주말</strong><div className="art-card-bottom">1.14 — 1.17 <span>🇭🇰</span></div><div className="art-squiggle"/></div>
      <span className="art-caption">Make room for a little wonder.</span>
    </section>
    <section className="auth-panel">
      <div className="auth-box">
        <div className="mobile-brand"><span className="brand-icon"><Map size={18}/></span> tripnote</div>
        {children}
      </div>
    </section>
  </main>;
}
