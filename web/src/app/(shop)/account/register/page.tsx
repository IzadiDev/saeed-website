import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/AuthShell";
import { AccForm, Field, SubmitBtn } from "@/components/AccountForms";
import { currentCustomer } from "@/lib/customers";
import { registerAction } from "../actions";
import { cookies } from "next/headers";
import { fa } from "@/lib/format";
import { loyaltySettings, referrerByCode } from "@/lib/loyalty";

export const metadata: Metadata = { title: "ثبت‌نام", robots: { index: false } };

export default async function Register() {
  if (await currentCustomer()) redirect("/account");
  const ref = (await cookies()).get("ref")?.value;
  const s = loyaltySettings();
  const invited = s.enabled && ref && referrerByCode(ref) ? s.refereeBonus : 0;
  return (
    <AuthShell title="به خانواده ما" accent="خوش آمدید" lead="در کمتر از یک دقیقه حساب بسازید؛ پیگیری سفارش‌ها، ذخیره آدرس و خرید سریع‌تر.">
        {invited > 0 && <p className="club-invited">🎁 دوستتان شما را دعوت کرده است! بعد از اولین خرید، <b>{fa(invited)} امتیاز</b> هدیه می‌گیرید.</p>}
        <AccForm action={registerAction}>
          <Field name="name" label="نام و نام خانوادگی" autoComplete="name" required />
          <Field name="phone" label="شماره موبایل" inputMode="tel" autoComplete="tel" dir="ltr" placeholder="09121234567" required />
          <Field name="password" label="رمز عبور (حداقل ۸ کاراکتر)" type="password" autoComplete="new-password" minLength={8} required />
          <Field name="password2" label="تکرار رمز عبور" type="password" autoComplete="new-password" required />
          <p className="tiny">پس از ثبت‌نام، یک کد تأیید به موبایل شما پیامک می‌شود.</p>
          <SubmitBtn>ثبت‌نام</SubmitBtn>
        </AccForm>
        <div className="acc-links"><span /><Link href="/account/login">حساب دارید؟ وارد شوید ←</Link></div>
    </AuthShell>
  );
}
