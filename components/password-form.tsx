"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { FormEvent, useState } from "react";
import { updatePassword } from "@/app/account/password/actions";
import { NEW_PASSWORD_MIN_LENGTH, type PasswordMode } from "@/lib/password";

export default function PasswordForm({ userId, mode }: { userId: string; mode: PasswordMode }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const recovering = mode === "recovery";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    setError("");
    if (fields.get("password") !== fields.get("confirmation")) {
      setError("새 비밀번호와 확인 값이 일치하지 않아요.");
      return;
    }

    setBusy(true);
    try {
      const result = await updatePassword(userId, mode, fields);
      if (result.error) setError(result.error);
      else {
        form.reset();
        setSaved(true);
      }
    } catch {
      setError("요청을 완료하지 못했어요. 잠시 후 다시 시도해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <div className="auth-heading">
      <h1>{recovering ? "새 비밀번호 설정" : "비밀번호 변경"}</h1>
      {!saved && <p>{recovering ? "새 비밀번호를 입력해 주세요." : "현재 비밀번호를 확인하고 새 비밀번호를 저장하세요."}</p>}
    </div>
    {saved ? <p className="form-message" role="status">비밀번호를 변경했어요.</p> : <>
      <form className="auth-form" onSubmit={submit} onChange={() => setError("")}>
        {!recovering && <label>현재 비밀번호<input name="currentPassword" type="password" autoComplete="current-password" disabled={busy} required/></label>}
        <label>새 비밀번호<input name="password" type="password" autoComplete="new-password" minLength={NEW_PASSWORD_MIN_LENGTH}
          placeholder={NEW_PASSWORD_MIN_LENGTH + "자 이상 입력"} disabled={busy} required/></label>
        <label>새 비밀번호 확인<input name="confirmation" type="password" autoComplete="new-password" minLength={NEW_PASSWORD_MIN_LENGTH} disabled={busy} required/></label>
        <button className="primary-button" disabled={busy}>{busy ? "저장 중…" : "비밀번호 저장"}<ArrowRight size={17}/></button>
      </form>
      {error && <p className="form-message" role="alert">{error}</p>}
    </>}
    <div className="auth-link-row">
      <Link className="auth-text-link" href={recovering ? "/login" : "/"}>
        {recovering ? "로그인으로 돌아가기" : "여행 노트로 돌아가기"}
      </Link>
    </div>
  </>;
}
