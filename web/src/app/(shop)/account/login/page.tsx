import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { AccForm, Field, SubmitBtn } from "@/components/AccountForms";
import { currentCustomer } from "@/lib/customers";
import { loginAction } from "../actions";

export const metadata: Metadata = { title: "ورود", robots: { index: false } };

export default async function Login(props: { searchParams: Promise<{ next?: string }> }) {
  if (await currentCustomer()) redirect("/account");
  const { next = "/account" } = await props.searchParams;
  return (
    <AuthShell title="خوش برگشتید؛" accent="وارد شوید" lead="با شماره موبایل و رمز عبور وارد حساب کاربری خود شوید.">
        <AccForm action={loginAction}>
          <input type="hidden" name="next" value={next} />
          <Field name="phone" label="شماره موبایل" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="09121234567" required />
          <Field name="password" label="رمز عبور" type="password" autoComplete="current-password" required />
          <SubmitBtn>ورود</SubmitBtn>
        </AccForm>
        <div className="acc-links"><Link href="/account/reset">رمز عبور را فراموش کرده‌اید؟</Link><Link href={`/account/register${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`}>ساخت حساب جدید ←</Link></div>
    </AuthShell>
  );
}
