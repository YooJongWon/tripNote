"use server";

import { redirect } from "next/navigation";
import { getPasswordMode, NEW_PASSWORD_MIN_LENGTH, type PasswordMode } from "@/lib/password";
import { createClient } from "@/lib/supabase/server";

export async function updatePassword(userId: string, mode: PasswordMode, formData: FormData): Promise<{ error: string | null }> {
  const password = formData.get("password");
  const confirmation = formData.get("confirmation");
  const currentPassword = formData.get("currentPassword");

  if (typeof password !== "string" || password.length < NEW_PASSWORD_MIN_LENGTH) {
    return { error: "새 비밀번호를 " + NEW_PASSWORD_MIN_LENGTH + "자 이상 입력해 주세요." };
  }
  if (password !== confirmation) return { error: "새 비밀번호와 확인 값이 일치하지 않아요." };
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    return { error: "Supabase 인증 설정을 확인해 주세요." };
  }

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub || claims.sub !== userId || mode !== getPasswordMode(claims.amr)) {
    return { error: "로그인 상태가 바뀌었어요. 다시 로그인하거나 새 재설정 링크를 요청해 주세요." };
  }

  let passwordUpdate: { password: string; current_password?: string } = { password };
  if (mode === "change") {
    if (typeof currentPassword !== "string" || !currentPassword) return { error: "현재 비밀번호를 입력해 주세요." };
    if (password === currentPassword) return { error: "현재 비밀번호와 다른 비밀번호를 입력해 주세요." };
    if (!claims.email) return { error: "이 계정의 이메일을 확인할 수 없어요." };

    // Verify the old password even when the project's current-password option is off.
    const { data: signedIn, error } = await supabase.auth.signInWithPassword({ email: claims.email, password: currentPassword });
    if (error) {
      return { error: error.code === "invalid_credentials"
        ? "현재 비밀번호가 일치하지 않아요."
        : "현재 비밀번호를 확인할 수 없어요. 잠시 후 다시 시도해 주세요." };
    }
    if (signedIn.user?.id !== claims.sub) {
      await supabase.auth.signOut({ scope: "local" });
      redirect("/login");
    }
    passwordUpdate = { password, current_password: currentPassword };
  }

  const { error } = await supabase.auth.updateUser(passwordUpdate);
  if (error) {
    if (error.code === "same_password") return { error: "현재 비밀번호와 다른 비밀번호를 입력해 주세요." };
    if (error.code === "weak_password") return { error: "더 강력한 비밀번호를 사용해 주세요." };
    return { error: "비밀번호를 바꾸지 못했어요. 인증 상태를 확인한 뒤 다시 시도해 주세요." };
  }

  if (mode === "recovery") {
    await supabase.auth.signOut({ scope: "local" });
    redirect("/login?notice=password-reset");
  }
  return { error: null };
}
