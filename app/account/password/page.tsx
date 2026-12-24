import { redirect } from "next/navigation";
import AuthLayout from "@/components/auth-layout";
import PasswordForm from "@/components/password-form";
import { getPasswordMode } from "@/lib/password";
import { createClient } from "@/lib/supabase/server";

export default async function PasswordPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) redirect("/login");
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims.sub) redirect("/login");

  const { claims } = data;
  return <AuthLayout><PasswordForm userId={claims.sub} mode={getPasswordMode(claims.amr)}/></AuthLayout>;
}
