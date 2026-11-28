import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { AccForm, Field, OtpBox, SubmitBtn } from "@/components/AccountForms";
import { currentCustomer, maskPhone } from "@/lib/customers";
import { sendVerifyCodeAction, verifyCodeAction } from "../actions";

export const metadata: Metadata = { title: "تأیید شماره موبایل", robots: { index: false } };

export default async function Verify(props: { searchParams: Promise<{ sent?: string }> }) {
  const c = await currentCustomer();
  if (!c) redirect("/account/login?next=/account/verify");
  if (c.verified) redirect("/account");
  const sent = (await props.searchParams).sent === "1";
  return (
    <AuthShell title="تأیید" accent="شماره موبایل">
        <div className="acc-shield pulse">✆</div>
        <p className="muted">کد ۶ رقمی ارسال‌شده به <b dir="ltr">{maskPhone(c.phone)}</b> را وارد کنید. پس از تأیید، سفارش‌های قبلی شما با این شماره هم در حسابتان نمایش داده می‌شوند.</p>
        <AccForm action={verifyCodeAction}>
          <Field name="code" label="کد تأیید" inputMode="numeric" autoComplete="one-time-code" dir="ltr" maxLength={6} className="otp-input" placeholder="------" required autoFocus />
          <SubmitBtn>تأیید شماره</SubmitBtn>
          <OtpBox resendAction={sendVerifyCodeAction} initialWait={sent ? 60 : 0} />
        </AccForm>
        <div className="acc-links"><Link href="/account">بعداً انجام می‌دهم</Link></div>
    </AuthShell>
  );
}
