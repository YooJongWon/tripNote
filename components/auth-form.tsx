"use client";

import { FormEvent, useState } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "signup" | "forgot";

const headings = {
  login: { title: "다시 만나요!", description: "로그인하고 다음 여행을 이어서 계획하세요.", action: "로그인" },
  signup: { title: "여행 노트를 시작해요", description: "계정을 만들고 나만의 여행을 기록해 보세요.", action: "계정 만들기" },
  forgot: { title: "비밀번호 찾기", description: "가입한 이메일로 재설정 링크를 요청하세요.", action: "재설정 링크 보내기" },
};

function authErrorMessage({ code, status, message }: { code?: string; status?: number; message: string }) {
  if (code === "invalid_credentials" || message === "Invalid login credentials") return "이메일 또는 비밀번호가 올바르지 않아요.";
  if (code === "email_not_confirmed") return "인증 메일의 링크를 먼저 열어 주세요.";
  if (code === "user_already_exists" || code === "email_exists") return "이미 등록된 이메일이에요. 로그인하거나 비밀번호를 찾아 주세요.";
  if (code === "weak_password") return "더 강력한 비밀번호를 사용해 주세요.";
  if (status === 429) return "요청이 너무 많아요. 잠시 후 다시 시도해 주세요.";
  return "인증 요청을 완료하지 못했어요. 입력을 확인하고 다시 시도해 주세요.";
}

export default function AuthForm({ initialMessage }: { initialMessage: string }) {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(initialMessage);
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const { title, description, action } = headings[mode];

  function changeMode(next: Mode) {
    setMode(next);
    setPassword("");
    setMessage("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!configured) {
      setMessage("Supabase 설정이 필요합니다. .env.local에 프로젝트 URL과 anon key를 입력해 주세요.");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      const supabase = createClient();
      const redirectTo = window.location.origin + "/auth/callback";
      const address = email.trim();
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(address, { redirectTo });
        setMessage(error
          ? "지금은 재설정 링크를 요청할 수 없어요. 잠시 후 다시 시도해 주세요."
          : "등록된 이메일이면 재설정 링크가 전송됩니다. 링크를 요청한 브라우저에서 메일의 링크를 열어 주세요.");
        return;
      }

      const result = mode === "login"
        ? await supabase.auth.signInWithPassword({ email: address, password })
        : await supabase.auth.signUp({ email: address, password, options: { emailRedirectTo: redirectTo } });
      if (result.error) setMessage(authErrorMessage(result.error));
      else if (mode === "signup" && !result.data.session) setMessage("가입 확인 메일을 보냈습니다. 메일의 링크를 눌러 가입을 완료해 주세요.");
      else window.location.assign("/");
    } catch {
      setMessage("요청을 완료하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="auth-heading"><h1>{title}</h1><p>{description}</p></div>
    <form onSubmit={submit} className="auth-form">
      <label>이메일<input required type="email" autoComplete="email" placeholder="hello@example.com" disabled={busy}
        value={email} onChange={event => { setEmail(event.target.value); setMessage(""); }}/></label>
      {mode !== "forgot" && <label>비밀번호<input required minLength={6} type="password"
        autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="6자 이상 입력" disabled={busy}
        value={password} onChange={event => { setPassword(event.target.value); setMessage(""); }}/></label>}
      <button className="primary-button" disabled={busy}>{busy ? "잠시만요…" : action}<ArrowRight size={17}/></button>
    </form>
    {message && <p className="form-message" role="status">{message}</p>}
    {mode === "login" && <div className="auth-link-row">
      <button type="button" className="auth-text-link" disabled={busy} onClick={() => changeMode("forgot")}>비밀번호 찾기</button>
    </div>}
    <p className="auth-switch">
      {mode === "login" ? "처음 오셨나요? " : mode === "signup" ? "이미 계정이 있나요? " : ""}
      <button type="button" disabled={busy} onClick={() => changeMode(mode === "login" ? "signup" : "login")}>
        {mode === "login" ? "회원가입" : mode === "forgot" ? "로그인으로 돌아가기" : "로그인"}
      </button>
    </p>
    <div className="auth-secure"><LockKeyhole size={14}/> 내 여행은 나만 볼 수 있어요</div>
  </>;
}
