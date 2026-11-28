import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { ResetFlow } from "@/components/ResetFlow";

export const metadata: Metadata = { title: "بازیابی رمز عبور", robots: { index: false } };
export default function Reset() {
  return <AuthShell title="بازیابی" accent="رمز عبور" lead="کد تأیید به موبایل شما پیامک می‌شود."><ResetFlow /></AuthShell>;
}
