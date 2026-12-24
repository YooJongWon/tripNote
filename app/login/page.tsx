import AuthForm from "@/components/auth-form";
import AuthLayout from "@/components/auth-layout";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ notice?: string }> }) {
  const { notice } = await searchParams;
  const initialMessage = notice === "password-reset"
    ? "비밀번호를 재설정했어요. 새 비밀번호로 로그인해 주세요."
    : notice === "auth-link-invalid"
      ? "인증 링크를 확인할 수 없어요. 같은 브라우저에서 새 링크를 요청해 주세요."
      : "";
  return <AuthLayout><AuthForm initialMessage={initialMessage}/></AuthLayout>;
}
