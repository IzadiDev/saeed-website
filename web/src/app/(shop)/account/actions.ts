"use server";
import { ipFrom } from "@/lib/ip";
import { attachReferrer, onDelivered } from "@/lib/loyalty";
import { PROVINCES } from "@/lib/shippingMethods";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { getOrder, openRequest, orderEvents, setFulfilment } from "@/lib/db";
import { addReview, reviewableProducts } from "@/lib/reviews";
import { redirect } from "next/navigation";
import {
  checkOtp, currentCustomer, endCustomerSession, findByPhone, login, markPhoneVerified, normalizePhone,
  register, requestOtp, setPassword, startCustomerSession, updateProfile, validPhone,
} from "@/lib/customers";

export type AccState = { error?: string; ok?: string; fields?: Record<string, string>; wait?: number; step?: string; phone?: string } | null;

const ip = async () => {
  const h = await headers();
  return ipFrom(h);
};
const s = (fd: FormData, k: string, max = 200) => String(fd.get(k) ?? "").trim().slice(0, max);
/** Only allow same-site relative redirects after login (no open redirect). */
const safeNext = (v: string) => (/^\/(?!\/)[\w\-/#?=&.%]*$/.test(v) ? v : "/account");

export async function registerAction(_: AccState, fd: FormData): Promise<AccState> {
  if (s(fd, "password", 200) !== s(fd, "password2", 200)) return { error: "تکرار رمز عبور یکسان نیست", fields: { password2: "یکسان نیست" } };
  const r = register({ name: s(fd, "name", 80), phone: s(fd, "phone", 20), password: s(fd, "password", 200) }, await ip());
  if (!r.customer) return { error: r.error, fields: r.fields };
  attachReferrer(r.customer.id, r.customer.phone, (await cookies()).get("ref")?.value);
  await startCustomerSession(r.customer.id);
  // send the verification code right away
  await requestOtp(r.customer.phone, "verify", await ip());
  redirect("/account/verify?sent=1");
}

export async function loginAction(_: AccState, fd: FormData): Promise<AccState> {
  const r = login(s(fd, "phone", 20), s(fd, "password", 200), await ip());
  if (!r.customer) return { error: r.error };
  await startCustomerSession(r.customer.id);
  redirect(safeNext(s(fd, "next", 200)));
}

export async function logoutAction() {
  await endCustomerSession();
  redirect("/");
}

/* ---- phone verification (logged-in customer) ---- */
export async function sendVerifyCodeAction(_: AccState): Promise<AccState> {
  const c = await currentCustomer();
  if (!c) redirect("/account/login");
  if (c.verified) return { ok: "شماره شما قبلاً تأیید شده است" };
  const r = await requestOtp(c.phone, "verify", await ip());
  return r.ok ? { ok: "کد تأیید پیامک شد", wait: r.wait } : { error: r.error, wait: r.wait };
}

export async function verifyCodeAction(_: AccState, fd: FormData): Promise<AccState> {
  const c = await currentCustomer();
  if (!c) redirect("/account/login");
  const r = checkOtp(c.phone, "verify", s(fd, "code", 12));
  if (!r.ok) return { error: r.error, fields: { code: r.error! } };
  markPhoneVerified(c.id);
  redirect("/account?verified=1");
}

/* ---- forgot password: phone → code → new password ---- */
export async function resetRequestAction(_: AccState, fd: FormData): Promise<AccState> {
  const phone = normalizePhone(s(fd, "phone", 20));
  if (!validPhone(phone)) return { error: "شماره موبایل معتبر نیست", fields: { phone: "نامعتبر" } };
  // Same response whether or not the account exists (no account enumeration)
  if (findByPhone(phone)) {
    const r = await requestOtp(phone, "reset", await ip());
    if (r.error && !r.wait) return { error: r.error };
  }
  return { step: "code", phone, ok: "اگر این شماره ثبت‌نام کرده باشد، کد بازیابی برایش پیامک شد." };
}

export async function resetConfirmAction(_: AccState, fd: FormData): Promise<AccState> {
  const phone = normalizePhone(s(fd, "phone", 20));
  const pw = s(fd, "password", 200);
  if (pw.length < 8) return { step: "code", phone, error: "رمز عبور حداقل ۸ کاراکتر", fields: { password: "حداقل ۸ کاراکتر" } };
  const r = checkOtp(phone, "reset", s(fd, "code", 12));
  const c = findByPhone(phone);
  if (!r.ok || !c) return { step: "code", phone, error: r.error ?? "کد نامعتبر", fields: { code: r.error ?? "نامعتبر" } };
  setPassword(c.id, pw);
  markPhoneVerified(c.id); // receiving the SMS proves ownership
  await startCustomerSession(c.id);
  redirect("/account?reset=1");
}

/* ---- profile ---- */
export async function saveProfileAction(_: AccState, fd: FormData): Promise<AccState> {
  const c = await currentCustomer();
  if (!c) redirect("/account/login");
  const name = s(fd, "name", 80);
  if (name.length < 3) return { error: "نام را وارد کنید", fields: { name: "نام را وارد کنید" } };
  const postal = s(fd, "postalCode", 10);
  if (postal && !/^\d{10}$/.test(postal)) return { error: "کد پستی ۱۰ رقمی است", fields: { postalCode: "۱۰ رقم" } };
  const province = s(fd, "province", 40);
  updateProfile(c.id, { name, address: { province: (PROVINCES as readonly string[]).includes(province) ? province : "", city: s(fd, "city", 60), address: s(fd, "address", 400), postalCode: postal } });
  return { ok: "اطلاعات ذخیره شد" };
}

/* ---- order actions by the customer ---- */

const RETURN_DAYS = 7;

async function ownedOrder(id: string) {
  const c = await currentCustomer();
  if (!c) redirect("/account/login");
  const o = getOrder(id);
  if (!o || !(o.customerId === c.id || (c.verified && o.customer.phone === c.phone))) return null;
  return o;
}

/** Customers may ask to cancel until the parcel is handed to the carrier. */
export async function requestCancelAction(_: AccState, fd: FormData): Promise<AccState> {
  const o = await ownedOrder(s(fd, "id", 40));
  if (!o || o.status !== "paid" || !["new", "confirmed", "processing"].includes(o.fulfilment)) return { error: "این سفارش دیگر قابل لغو نیست" };
  if (o.request) return { error: "یک درخواست باز برای این سفارش وجود دارد" };
  const reason = s(fd, "reason", 300);
  if (reason.length < 3) return { error: "لطفاً دلیل لغو را بنویسید", fields: { reason: "الزامی" } };
  openRequest(o.id, "cancel", reason);
  revalidatePath(`/account/orders/${o.id}`);
  return { ok: "درخواست لغو ثبت شد. پس از بررسی، نتیجه را اطلاع می‌دهیم و مبلغ ظرف ۷۲ ساعت کاری بازگردانده می‌شود." };
}

export async function confirmReceiptAction(_: AccState, fd: FormData): Promise<AccState> {
  const o = await ownedOrder(s(fd, "id", 40));
  if (!o || o.status !== "paid" || o.fulfilment !== "shipped") return { error: "امکان ثبت تحویل وجود ندارد" };
  setFulfilment(o.id, "delivered", { note: "تحویل توسط مشتری تأیید شد", actor: "customer" });
  onDelivered(o);
  revalidatePath(`/account/orders/${o.id}`);
  return { ok: "از خرید شما سپاسگزاریم! 🌿" };
}

export async function requestReturnAction(_: AccState, fd: FormData): Promise<AccState> {
  const o = await ownedOrder(s(fd, "id", 40));
  if (!o || o.status !== "paid" || o.fulfilment !== "delivered") return { error: "این سفارش قابل مرجوع کردن نیست" };
  const delivered = [...orderEvents(o.id)].reverse().find((e) => e.type === "fulfilment" && e.value === "delivered");
  if (!delivered || Date.now() - Date.parse(delivered.createdAt) > RETURN_DAYS * 864e5) return { error: `مهلت ${RETURN_DAYS} روزه مرجوعی به پایان رسیده است` };
  if (o.request) return { error: "یک درخواست باز برای این سفارش وجود دارد" };
  const reason = s(fd, "reason", 300);
  if (reason.length < 3) return { error: "لطفاً دلیل مرجوعی را بنویسید", fields: { reason: "الزامی" } };
  openRequest(o.id, "return", reason);
  revalidatePath(`/account/orders/${o.id}`);
  return { ok: "درخواست مرجوعی ثبت شد. همکاران ما برای هماهنگی ارسال کالا با شما تماس می‌گیرند." };
}

/* ---- product reviews (verified buyers only) ---- */
export async function addReviewAction(_: AccState, fd: FormData): Promise<AccState> {
  const c = await currentCustomer();
  if (!c) redirect("/account/login");
  const productId = Number(s(fd, "productId", 10)), rating = Number(s(fd, "rating", 2));
  const body = s(fd, "body", 1000);
  if (!(rating >= 1 && rating <= 5)) return { error: "امتیاز (۱ تا ۵ ستاره) را انتخاب کنید" };
  if (body.length < 10) return { error: "نظر خود را کمی کامل‌تر بنویسید (حداقل ۱۰ کاراکتر)", fields: { body: "حداقل ۱۰ کاراکتر" } };
  const allowed = reviewableProducts(c.id, c.verified ? c.phone : null).find((x) => x.productId === productId);
  if (!allowed) return { error: "فقط برای محصولاتی که تحویل گرفته‌اید می‌توانید نظر ثبت کنید" };
  const err = addReview({ productId, customerId: c.id, orderId: allowed.orderId, author: c.name.split(" ")[0] + (c.name.split(" ")[1] ? ` ${c.name.split(" ")[1].charAt(0)}.` : ""), rating, body });
  if (err) return { error: err };
  // no revalidate: keep the form's thank-you visible; pages are rendered fresh on the next visit
  return { ok: "سپاس! نظر شما پس از بررسی منتشر می‌شود. 🌿" };
}
