import { redirect } from "next/navigation";
import { getCurrentAdmin } from "@/lib/auth";
import { LoginForm } from "@/components/login-form";

export default async function LoginPage() {
  if (await getCurrentAdmin()) redirect("/dashboard");
  return <LoginForm />;
}
