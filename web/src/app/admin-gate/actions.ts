"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { CATS, type Category, type SaleWindow, type Shape } from "@/data/catalog";
import { adminBase, checkPassword, clearFailures, clientIp, endSession, loginBlocked, recordFailure, requireAdmin, startSession, viaGate } from "@/lib/admin/auth";
import { deletePost, savePost, SLUG_RE } from "@/lib/blog";
import { FULFILMENT, addTrackingUpdate, getOrder, markCancelled, resolveRequest, setFulfilment, setStock, type Fulfilment } from "@/lib/db";
import { CARRIERS } from "@/lib/shipping";
import { saveSmsConfig, sendSms, smsConfig, type SmsConfig } from "@/lib/sms";
import { GATEWAY_ORDER, paymentConfig, savePaymentConfig, type BnplCreds } from "@/lib/payments/config";
import { SMS_PROVIDERS, SMS_TYPES, type ProviderId, type SmsKind } from "@/lib/sms/registry";
import { statusLabel } from "@/components/OrderTimeline";
import { deletePack, movePack, savePack } from "@/lib/packs";
import { barcodeError, getProduct, getProducts, saveProduct, slugError } from "@/lib/products";
import { addRedirect, categorySeo, deleteRedirect, saveCategorySeo, savePage } from "@/lib/seo";
import { moderateReview } from "@/lib/reviews";
import { gtinError, normalizeGtin } from "@/lib/gtin";
import { slugify } from "@/lib/slug";
import { saveUploadFile } from "@/lib/uploads";
import { parseEnamad, parseSamandehi, saveTrustBadges } from "@/lib/trust";
import { addInstaPost, deleteInstaPost, saveSocialSettings, setInstaHidden, syncInstagram } from "@/lib/social";
import { PROVINCES } from "@/lib/shippingMethods";
import { saveShippingSettings, shippingSettings } from "@/lib/shippingSettings";
import { deleteCoupon, getCoupon, normCode, saveCoupon, setCouponActive, type CouponKind } from "@/lib/coupons";
import { notifyTorob } from "@/lib/torob/webhook";
import { notifyRestock } from "@/lib/restock";
import { adjustPoints, onDelivered, saveLoyaltySettings } from "@/lib/loyalty";
import { findByPhone, normalizePhone } from "@/lib/customers";
import { saveRecoverySettings, sendReminder } from "@/lib/recovery";

/* Every action calls requireAdmin() first: server actions are public HTTP
   endpoints, so the page-level check alone is not enough. */

export type FormState = { error?: string; ok?: string; fields?: Record<string, string> } | null;

const s = (fd: FormData, k: string, max = 500) => String(fd.get(k) ?? "").trim().slice(0, max);
const int = (fd: FormData, k: string) => {
  const v = s(fd, k, 20).replace(/[,٬\s]/g, "").replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
  return v === "" ? null : /^\d+$/.test(v) ? Number(v) : NaN;
};
const touchPublic = () => { revalidatePath("/", "layout"); };

/* ---------------- auth ---------------- */
export async function loginAction(_: FormState, fd: FormData): Promise<FormState> {
  if (!(await viaGate())) return { error: "Not found" };
  const ip = await clientIp();
  if (loginBlocked(ip)) return { error: "تلاش‌های ناموفق زیاد بود. ۱۵ دقیقه دیگر دوباره امتحان کنید." };
  if (!checkPassword(String(fd.get("password") ?? ""))) {
    recordFailure(ip);
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return { error: "رمز عبور اشتباه است" };
  }
  clearFailures(ip);
  await startSession();
  redirect(adminBase());
}

export async function logoutAction() {
  await requireAdmin();
  await endSession();
  redirect(`${adminBase()}/login`);
}

/* ---------------- uploads ---------------- */
const saveUpload = saveUploadFile;

// shortcut: Unused uploads remain if an editor abandons a page, add cleanup if storage grows.
export async function uploadContentImageAction(fd: FormData) {
  await requireAdmin();
  if (!(fd.get("image") instanceof File)) return { error: "تصویر انتخاب نشده است" };
  return saveUpload(fd.get("image"), "content");
}

/* ---------------- products ---------------- */
const SHAPES: Shape[] = ["dropper", "pump", "tall", "jar", "tube", "soap", "compact", "box"];


export async function saveProductAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const idRaw = s(fd, "id", 10);
  const id = idRaw === "new" ? null : Number(idRaw);
  const existing = id != null ? getProduct(id, { includeHidden: true, raw: true }) : null;
  if (id != null && !existing) return { error: "محصول پیدا نشد" };

  const fields: Record<string, string> = {};
  const name = s(fd, "name", 200), desc = s(fd, "desc", 1000), cat = s(fd, "cat", 20) as Category;
  const price = int(fd, "price"), old = int(fd, "old");
  if (name.length < 3) fields.name = "نام محصول را وارد کنید";
  if (!(cat in CATS)) fields.cat = "دسته‌بندی نامعتبر";
  if (price == null || Number.isNaN(price) || price < 1000) fields.price = "قیمت (تومان) را درست وارد کنید";
  if (Number.isNaN(old) || (old != null && price != null && old <= price)) fields.old = "قیمت قبل باید بیشتر از قیمت فعلی باشد (یا خالی)";
  if (desc.length < 10) fields.desc = "توضیح کوتاه حداقل ۱۰ کاراکتر";
  const stock = int(fd, "stock"), lowStock = int(fd, "lowStock");
  if (Number.isNaN(stock) || (stock != null && stock > 1_000_000)) fields.stock = "تعداد را با عدد وارد کنید (یا خالی برای بدون شمارش)";
  if (Number.isNaN(lowStock)) fields.lowStock = "فقط عدد";
  const barcode = normalizeGtin(s(fd, "barcode", 20));
  const barcodeMsg = barcode ? gtinError(barcode) ?? barcodeError(barcode, id) : null;
  if (barcodeMsg) fields.barcode = barcodeMsg;
  // timed sale: Shamsi picker submits Gregorian day + HH:MM in Tehran time (fixed +03:30, no DST since 2022)
  let sale: SaleWindow | undefined;
  if (fd.get("saleOn") === "on") {
    const sp = int(fd, "salePrice");
    const at = (d: string, t: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && /^\d{2}:\d{2}$/.test(t) ? `${d}T${t}:00+03:30` : "";
    const start = at(s(fd, "saleStart", 10), s(fd, "saleStartTime", 5)), end = at(s(fd, "saleEnd", 10), s(fd, "saleEndTime", 5));
    if (sp == null || Number.isNaN(sp) || sp < 1000 || (price != null && sp >= price)) fields.salePrice = "قیمت شگفت‌انگیز باید کمتر از قیمت فروش باشد";
    if (!start) fields.saleStart = "زمان شروع را انتخاب کنید";
    if (!end) fields.saleEnd = "زمان پایان را انتخاب کنید";
    else if (start && Date.parse(end) <= Date.parse(start)) fields.saleEnd = "پایان باید بعد از شروع باشد";
    else if (Date.parse(end) <= Date.now() && end !== existing?.sale?.end) fields.saleEnd = "زمان پایان گذشته است";
    if (!fields.salePrice && start && end) sale = { price: sp!, start, end };
  }
  const slug = slugify(s(fd, "slug", 140) || name);
  const se = slugError(slug, id);
  if (se) fields.slug = se;
  if (Object.keys(fields).length) return { error: "لطفاً خطاها را برطرف کنید", fields };
  // keep old links alive when the URL changes
  if (existing?.slug && existing.slug !== slug) addRedirect(`/product/${existing.slug}`, `/product/${slug}`);

  const up = await saveUpload(fd.get("image"), `p${id ?? "new"}`);
  if (up.error) return { error: up.error, fields: { image: up.error } };
  const shape = s(fd, "shape", 20) as Shape;

  const saved = saveProduct(id, {
    cat, name, desc, price: price!, ...(old ? { old } : {}),
    // sales status → flags (active | out | soon | draft)
    out: s(fd, "status", 10) === "out", soon: s(fd, "status", 10) === "soon", hidden: s(fd, "status", 10) === "draft",
    img: up.url ?? (fd.get("removeImage") === "on" ? undefined : existing?.img),
    shape: SHAPES.includes(shape) ? shape : existing?.shape ?? "dropper",
    shade: s(fd, "shade", 9) || existing?.shade,
    color: existing?.color, short: existing?.short,
    slug, metaTitle: s(fd, "metaTitle", 70) || undefined, metaDescription: s(fd, "metaDescription", 170) || undefined,
    ...(barcode ? { barcode } : {}),
    glow: existing?.glow ?? "#e2c08d33",
    ...(lowStock != null ? { lowStock } : {}),
    ...(sale ? { sale } : {}),
  });
  const counted = existing?.stock ?? null;
  if (stock !== counted) setStock(saved.id, stock, s(fd, "stockNote", 80) || null);
  const fresh = getProduct(saved.id, { includeHidden: true })!;
  touchPublic();

  // Ask Torob to re-crawl this product (no-op until TOROB_WEBHOOK_TOKEN is set)
  let torob = "";
  if (process.env.TOROB_WEBHOOK_TOKEN) {
    try {
      const [r] = await notifyTorob([saved]);
      torob = r.status === 200 ? " — به ترب اطلاع داده شد" : ` — ترب: HTTP ${r.status}`;
    } catch (e) { torob = ` — اطلاع به ترب ناموفق: ${(e as Error).message}`; }
  }
  // Back in stock → text everyone who asked to be told
  let restock = "";
  if (existing && (existing.out || existing.soon) && !fresh.out && !fresh.soon && !fresh.hidden) {
    const r = await notifyRestock(fresh);
    if (r.skipped) restock = " — قالب پیامک «موجود شد» تنظیم نشده؛ منتظران هنوز در صف هستند";
    else if (r.sent || r.failed) restock = ` — پیامک موجود شدن برای ${r.sent.toLocaleString("fa-IR")} نفر ارسال شد${r.failed ? ` (${r.failed.toLocaleString("fa-IR")} ناموفق)` : ""}`;
  }
  if (id == null) redirect(`${adminBase()}/products/${saved.id}?created=1`);
  return { ok: `ذخیره شد${torob}${restock}` };
}

/* ---------------- packs ---------------- */
export async function savePackAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const idRaw = s(fd, "id", 10);
  const id = idRaw === "new" ? null : Number(idRaw);
  const valid = new Set(getProducts({ includeHidden: true }).map((p) => p.id));
  const ids = fd.getAll("ids").map(Number).filter((x) => valid.has(x));
  const fields: Record<string, string> = {};
  const name = s(fd, "name", 120), price = int(fd, "price");
  if (name.length < 3) fields.name = "نام پکیج را وارد کنید";
  if (ids.length < 2) fields.ids = "حداقل ۲ محصول انتخاب کنید";
  if (price == null || Number.isNaN(price) || price < 1000) fields.price = "قیمت پکیج (تومان) را وارد کنید";
  const up = await saveUpload(fd.get("image"), `pack${id ?? "new"}`);
  if (up.error) fields.image = up.error;
  const img = up.url ?? s(fd, "currentImg", 300);
  if (!img) fields.image = "تصویر پکیج را بارگذاری کنید";
  if (Object.keys(fields).length) return { error: "لطفاً خطاها را برطرف کنید", fields };
  const bg = s(fd, "bg", 200);
  const saved = savePack(id, {
    name, tag: s(fd, "tag", 40), desc: s(fd, "desc", 300), img, ids, price: price!,
    bg: /^linear-gradient\([#a-zA-Z0-9,%.\s()]+\)$/.test(bg) ? bg : "linear-gradient(160deg,#3b4a2f,#1a2014 70%)",
    hidden: fd.get("hidden") === "on",
  });
  touchPublic();
  if (id == null) redirect(`${adminBase()}/packs/${saved.id}?created=1`);
  return { ok: "پکیج ذخیره شد" };
}

export async function deletePackAction(fd: FormData) {
  await requireAdmin();
  deletePack(Number(fd.get("id")));
  touchPublic();
  redirect(`${adminBase()}/packs`);
}

export async function movePackAction(fd: FormData) {
  await requireAdmin();
  movePack(Number(fd.get("id")), fd.get("dir") === "up" ? -1 : 1);
  touchPublic();
  redirect(`${adminBase()}/packs`);
}

/* ---------------- blog ---------------- */
export async function savePostAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const original = s(fd, "original", 120);
  const slug = s(fd, "slug", 120).toLowerCase();
  const fields: Record<string, string> = {};
  const title = s(fd, "title", 200), body = s(fd, "body", 100_000), date = s(fd, "date", 10);
  if (title.length < 5) fields.title = "عنوان را وارد کنید";
  if (!SLUG_RE.test(slug)) fields.slug = "فقط حروف کوچک انگلیسی، عدد و خط تیره (مثل hair-care-tips)";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) fields.date = "تاریخ نامعتبر";
  if (body.length < 50) fields.body = "متن مقاله خیلی کوتاه است";
  const up = await saveUpload(fd.get("image"), `blog-${slug || "post"}`);
  if (up.error) fields.image = up.error;
  if (Object.keys(fields).length) return { error: "لطفاً خطاها را برطرف کنید", fields };

  const err = savePost(original === "new" ? null : original, {
    slug, title, body, date,
    description: s(fd, "description", 300),
    author: s(fd, "author", 80) || "تیم تحریریه",
    cover: up.url ?? (s(fd, "currentCover", 300) || "/products/pack-hair.webp"),
    tags: s(fd, "tags", 200).split(/[,،]/).map((t) => t.trim()).filter(Boolean).slice(0, 6),
    products: fd.getAll("products").map(Number).filter(Number.isFinite),
    published: fd.get("published") === "on",
  });
  if (err) return { error: err, fields: { slug: err } };
  touchPublic();
  if (original !== slug) redirect(`${adminBase()}/blog/${slug}?saved=1`);
  return { ok: "مقاله ذخیره شد" };
}

export async function deletePostAction(fd: FormData) {
  await requireAdmin();
  deletePost(String(fd.get("slug")));
  touchPublic();
  redirect(`${adminBase()}/blog`);
}

/* ---------------- orders ---------------- */
export async function updateOrderStatusAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = s(fd, "id", 40), f = s(fd, "fulfilment", 20) as Fulfilment;
  const order = getOrder(id);
  if (!order || order.status !== "paid") return { error: "فقط سفارش‌های پرداخت‌شده قابل تغییر وضعیت هستند" };
  if (!FULFILMENT.includes(f)) return { error: "وضعیت نامعتبر" };
  const trackingCode = s(fd, "trackingCode", 40).replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))) || null;
  const carrierRaw = s(fd, "carrier", 40), carrier = (CARRIERS as readonly string[]).includes(carrierRaw) ? carrierRaw : null;
  if (f === "shipped" && !trackingCode && !order.trackingCode) return { error: "برای «ارسال شد» کد رهگیری را وارد کنید", fields: { trackingCode: "الزامی" } };
  setFulfilment(id, f, { note: s(fd, "note", 300) || null, trackingCode, carrier });
  if (f === "delivered") onDelivered(order);
  touchPublic(); // re-render the page so the timeline/defaults reflect the new state
  const label = statusLabel({ status: "paid", fulfilment: f, carrier: carrier ?? order.carrier });
  let sms = "";
  if (fd.get("notify") === "on") {
    const r = await sendSms("status", order.customer.phone, { name: order.customer.name.split(/\s+/)[0] || "مشتری", order: order.id, status: label, tracking: trackingCode ?? order.trackingCode ?? "-" });
    sms = r.ok ? " — پیامک برای مشتری ارسال شد" : ` — پیامک ارسال نشد (${r.error})`;
  }
  return { ok: `وضعیت به «${label}» تغییر کرد${sms}` };
}

export async function trackingUpdateAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const id = s(fd, "id", 40), note = s(fd, "note", 200);
  if (!getOrder(id)) return { error: "سفارش پیدا نشد" };
  if (note.length < 3) return { error: "متن به‌روزرسانی را بنویسید", fields: { note: "الزامی" } };
  addTrackingUpdate(id, note);
  touchPublic();
  return { ok: "به‌روزرسانی مرسوله برای مشتری نمایش داده می‌شود" };
}

export async function resolveRequestAction(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  resolveRequest(id, fd.get("decision") === "approve", String(fd.get("note") ?? "").trim().slice(0, 300) || null);
  touchPublic();
  redirect(`${adminBase()}/orders/${id}`);
}

export async function cancelOrderAction(fd: FormData) {
  await requireAdmin();
  const id = String(fd.get("id"));
  if (getOrder(id)?.status === "paid") markCancelled(id, String(fd.get("note") ?? "") || null); // reported to Torob as "cancelled"
  redirect(`${adminBase()}/orders/${id}`);
}

/* ---------------- integrations ---------------- */
export async function torobNotifyAllAction(_: FormState): Promise<FormState> {
  await requireAdmin();
  try {
    const res = await notifyTorob(getProducts());
    const bad = res.filter((r) => r.status !== 200);
    return bad.length ? { error: `ترب: ${bad.map((b) => `HTTP ${b.status} ${b.body.slice(0, 120)}`).join(" | ")}` } : { ok: `${res.length} دسته ارسال شد؛ ترب محصولات را دوباره بررسی می‌کند.` };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

/* ---------------- SEO ---------------- */
export async function saveCategorySeoAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const k = s(fd, "cat", 20) as Category;
  if (!(k in CATS)) return { error: "دسته نامعتبر" };
  const cur = categorySeo()[k];
  saveCategorySeo(k, { slug: cur.slug, h1: s(fd, "h1", 120) || cur.h1, intro: s(fd, "intro", 3000), metaTitle: s(fd, "metaTitle", 70), metaDescription: s(fd, "metaDescription", 170) });
  touchPublic();
  return { ok: `«${CATS[k]}» ذخیره شد` };
}

export async function addRedirectAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const err = addRedirect(s(fd, "from", 400).replace(/^https?:\/\/[^/]+/, ""), s(fd, "to", 400));
  return err ? { error: err } : { ok: "ریدایرکت اضافه شد" };
}

/** Bulk import: one per line — "old-path new-path" (space, tab or comma separated). */
export async function importRedirectsAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const lines = s(fd, "bulk", 50_000).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let ok = 0; const bad: string[] = [];
  for (const l of lines) {
    const [from, to] = l.split(/[\s,\t]+/);
    const err = from && to ? addRedirect(from.replace(/^https?:\/\/[^/]+/, ""), to) : "قالب نادرست";
    if (err) bad.push(`${l} (${err})`); else ok++;
  }
  return bad.length ? { error: `${ok} مورد اضافه شد؛ خطا: ${bad.slice(0, 5).join(" | ")}` } : { ok: `${ok} ریدایرکت اضافه شد` };
}

export async function deleteRedirectAction(fd: FormData) {
  await requireAdmin();
  deleteRedirect(String(fd.get("from")));
  redirect(`${adminBase()}/seo?tab=redirects`);
}

export async function savePageAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const slug = slugify(s(fd, "slug", 120)), title = s(fd, "title", 120);
  if (!slug || title.length < 2) return { error: "عنوان و نامک را وارد کنید" };
  savePage({ slug, title, body: s(fd, "body", 50_000), metaDescription: s(fd, "metaDescription", 170) });
  touchPublic();
  return { ok: "صفحه ذخیره شد" };
}

export async function moderateReviewAction(fd: FormData) {
  await requireAdmin();
  const status = fd.get("decision") === "approve" ? "approved" : "rejected";
  moderateReview(Number(fd.get("id")), status, String(fd.get("reply") ?? "").trim().slice(0, 500) || null);
  touchPublic();
  redirect(`${adminBase()}/reviews`);
}

/* ---------------- discount codes ---------------- */
export async function saveCouponAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const original = s(fd, "original", 40) || null;
  const code = normCode(s(fd, "code", 40));
  const kind = s(fd, "kind", 10) as CouponKind;
  const value = int(fd, "value"), minTotal = int(fd, "minTotal"), maxDiscount = int(fd, "maxDiscount"), usageLimit = int(fd, "usageLimit"), days = int(fd, "days");
  const fields: Record<string, string> = {};
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) fields.code = "۳ تا ۳۰ حرف انگلیسی، عدد، - یا _";
  else if (code !== original && getCoupon(code)) fields.code = "این کد قبلاً ساخته شده است";
  if (!["percent", "fixed", "shipping"].includes(kind)) fields.kind = "نوع تخفیف را انتخاب کنید";
  if (kind === "percent" && (value == null || Number.isNaN(value) || value < 1 || value > 90)) fields.value = "درصد بین ۱ تا ۹۰";
  if (kind === "fixed" && (value == null || Number.isNaN(value) || value < 1000)) fields.value = "مبلغ تخفیف (تومان) را وارد کنید";
  for (const [k, v] of [["minTotal", minTotal], ["maxDiscount", maxDiscount], ["usageLimit", usageLimit], ["days", days]] as const)
    if (Number.isNaN(v)) fields[k] = "فقط عدد";
  if (Object.keys(fields).length) return { error: "لطفاً خطاها را برطرف کنید", fields };
  const prev = original ? getCoupon(original) : null;
  const endsAt = fd.get("noExpiry") === "on" ? null : days ? new Date(Date.now() + days! * 86_400_000).toISOString() : prev?.endsAt ?? null;
  saveCoupon({
    code, kind, value: kind === "shipping" ? 0 : value!, minTotal: minTotal ?? 0,
    maxDiscount: kind === "percent" ? maxDiscount || null : null, startsAt: prev?.startsAt ?? null, endsAt,
    usageLimit: usageLimit || null, oncePerCustomer: fd.get("oncePerCustomer") === "on", firstOrderOnly: fd.get("firstOrderOnly") === "on",
    active: fd.get("active") === "on", note: s(fd, "note", 200),
  }, original);
  if (original !== code) redirect(`${adminBase()}/coupons/${code}?saved=1`);
  return { ok: "کد تخفیف ذخیره شد" };
}
export async function toggleCouponAction(fd: FormData) {
  await requireAdmin();
  const c = getCoupon(String(fd.get("code") ?? ""));
  if (c) setCouponActive(c.code, !c.active);
  revalidatePath(`${adminBase()}/coupons`);
}
export async function deleteCouponAction(fd: FormData) {
  await requireAdmin();
  deleteCoupon(normCode(String(fd.get("code") ?? "")));
  redirect(`${adminBase()}/coupons`);
}

/* ---------------- abandoned-cart recovery ---------------- */
export async function saveRecoveryAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const delay = int(fd, "delayMin");
  if (delay == null || Number.isNaN(delay) || delay < 15 || delay > 1200) return { error: "لطفاً خطاها را برطرف کنید", fields: { delayMin: "بین ۱۵ تا ۱۲۰۰ دقیقه" } };
  const coupon = s(fd, "coupon", 40);
  if (coupon && !getCoupon(coupon)) return { error: "لطفاً خطاها را برطرف کنید", fields: { coupon: "این کد تخفیف وجود ندارد" } };
  saveRecoverySettings({ enabled: fd.get("enabled") === "on", delayMin: delay, coupon: coupon ? normCode(coupon) : "" });
  return { ok: "تنظیمات ذخیره شد" };
}
export async function remindNowAction(fd: FormData) {
  await requireAdmin();
  const o = getOrder(String(fd.get("id") ?? ""));
  if (!o || (o.status !== "pending" && o.status !== "failed") || o.remindedAt) redirect(`${adminBase()}/recovery`);
  const err = await sendReminder(o, "admin");
  redirect(`${adminBase()}/recovery?${err ? `err=${encodeURIComponent(err)}` : "sent=1"}`);
}

/* ---------------- customer club ---------------- */
export async function saveLoyaltyAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const n = (k: string, min: number, max: number) => { const v = int(fd, k); return v == null || Number.isNaN(v) || v < min || v > max ? null : v; };
  const v = { earnPer: n("earnPer", 1000, 10_000_000), pointValue: n("pointValue", 1, 100_000), minRedeem: n("minRedeem", 0, 1_000_000), maxPercent: n("maxPercent", 1, 100), referrerBonus: n("referrerBonus", 0, 1_000_000), refereeBonus: n("refereeBonus", 0, 1_000_000), holdDays: n("holdDays", 0, 60) };
  const fields: Record<string, string> = {};
  for (const [k, x] of Object.entries(v)) if (x == null) fields[k] = "عدد نامعتبر";
  if (Object.keys(fields).length) return { error: "لطفاً خطاها را برطرف کنید", fields };
  saveLoyaltySettings({ enabled: fd.get("enabled") === "on", ...(v as Required<{ [K in keyof typeof v]: number }>) });
  return { ok: "تنظیمات باشگاه ذخیره شد" };
}
export async function adjustPointsAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const c = findByPhone(normalizePhone(s(fd, "phone", 20)));
  const raw = s(fd, "delta", 12).replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[−–]/g, "-");
  const delta = /^[+-]?\d+$/.test(raw) ? Number(raw) : NaN;
  const note = s(fd, "note", 80);
  const fields: Record<string, string> = {};
  if (!c) fields.phone = "مشتری با این شماره پیدا نشد";
  if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 1_000_000) fields.delta = "مثلاً 200 یا -50";
  if (note.length < 3) fields.note = "دلیل را بنویسید";
  if (Object.keys(fields).length) return { error: "لطفاً خطاها را برطرف کنید", fields };
  adjustPoints(c!.id, delta, note);
  return { ok: `${delta > 0 ? "+" : ""}${delta.toLocaleString("fa-IR")} امتیاز برای ${c!.name} ثبت شد` };
}

/* ---------------- stock count (all products at once) ---------------- */
export async function saveStockAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const note = s(fd, "note", 80) || "انبارگردانی";
  const fields: Record<string, string> = {};
  const updates: [number, number | null][] = [];
  for (const p of getProducts({ includeHidden: true })) {
    if (!fd.has(`s${p.id}`)) continue;
    const v = int(fd, `s${p.id}`);
    if (Number.isNaN(v) || (v != null && v > 1_000_000)) { fields[`s${p.id}`] = "عدد"; continue; }
    if (v !== (p.stock ?? null)) updates.push([p.id, v]);
  }
  if (Object.keys(fields).length) return { error: "لطفاً خطاها را برطرف کنید", fields };
  const before = new Map(getProducts({ includeHidden: true }).map((p) => [p.id, p]));
  for (const [id, v] of updates) setStock(id, v, note);
  // anything that came back in stock → tell the people waiting
  let texted = 0;
  for (const [id] of updates) {
    const was = before.get(id), now = getProduct(id, { includeHidden: true });
    if (was?.out && now && !now.out && !now.soon && !now.hidden) texted += (await notifyRestock(now)).sent;
  }
  touchPublic();
  return { ok: updates.length ? `${updates.length.toLocaleString("fa-IR")} محصول به‌روز شد${texted ? ` — ${texted.toLocaleString("fa-IR")} پیامک «موجود شد» ارسال شد` : ""}` : "تغییری نبود" };
}

/* ---------------- shipping methods ---------------- */
export async function saveShippingAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const cur = shippingSettings();
  const fields: Record<string, string> = {};
  const originProvince = s(fd, "originProvince", 40), originCity = s(fd, "originCity", 60), prep = int(fd, "prepDays");
  if (!(PROVINCES as readonly string[]).includes(originProvince)) fields.originProvince = "استان را انتخاب کنید";
  if (originCity.length < 2) fields.originCity = "شهر مبدأ";
  if (prep == null || Number.isNaN(prep) || prep > 10) fields.prepDays = "۰ تا ۱۰";
  const methods = cur.methods.map((m) => {
    const k = (x: string) => `${m.id}_${x}`;
    const num = (x: string, req: boolean) => { const v = int(fd, k(x)); if (Number.isNaN(v) || (req && v == null) || (v != null && v > 100_000_000)) fields[k(x)] = "عدد"; return v; };
    const eta = (x: string): [number, number] => { const a = num(`${x}Min`, true) ?? 0, b = num(`${x}Max`, true) ?? 0; if (b < a) fields[k(`${x}Max`)] = "≥ حداقل"; return [a, Math.max(a, b)]; };
    const scope = s(fd, k("scope"), 10);
    const name = s(fd, k("name"), 40);
    if (name.length < 2) fields[k("name")] = "نام";
    return {
      ...m, name, desc: s(fd, k("desc"), 120), active: fd.get(k("active")) === "on",
      scope: (["all", "province", "city"].includes(scope) ? scope : m.scope) as typeof m.scope,
      priceIn: num("priceIn", true) ?? 0, priceOut: num("priceOut", true) ?? 0, freeOver: num("freeOver", false),
      etaIn: eta("etaIn"), etaOut: eta("etaOut"),
    };
  });
  if (!methods.some((m) => m.active)) return { error: "حداقل یک روش ارسال باید فعال باشد" };
  if (Object.keys(fields).length) return { error: "لطفاً خطاها را برطرف کنید", fields };
  saveShippingSettings({ originProvince, originCity, prepDays: prep!, methods });
  return { ok: "روش‌های ارسال ذخیره شد" };
}

/* ---------------- contact channels & Instagram ---------------- */
export async function saveSocialAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const fields: Record<string, string> = {};
  const en = (k: string) => s(fd, k, 30).replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
  const user = (k: string) => { const v = s(fd, k, 40).replace(/^@/, "").replace(/^https?:\/\/[^/]+\//, "").replace(/\/$/, ""); if (v && !/^[A-Za-z0-9_.]{3,40}$/.test(v)) fields[k] = "فقط نام کاربری (حروف انگلیسی، عدد، _ و .)"; return v; };
  const phone = en("phone").replace(/[\s-]/g, ""), whatsapp = en("whatsapp").replace(/[\s-]/g, "");
  if (phone && !/^\+?\d{8,14}$/.test(phone)) fields.phone = "شماره نامعتبر";
  if (whatsapp && !/^(\+98|0098|0)?9\d{9}$/.test(whatsapp)) fields.whatsapp = "شماره موبایل واتساپ (۰۹…)";
  const v = { telegram: user("telegram"), instagram: user("instagram"), eitaa: user("eitaa"), bale: user("bale") };
  if (Object.keys(fields).length) return { error: "لطفاً خطاها را برطرف کنید", fields };
  saveSocialSettings({ phone, whatsapp, ...v, hours: s(fd, "hours", 60), greeting: s(fd, "greeting", 120) || "سلام", floating: fd.get("floating") === "on" });
  touchPublic();
  return { ok: "اطلاعات تماس ذخیره شد" };
}
export async function addInstaAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const url = s(fd, "url", 300);
  const fields: Record<string, string> = {};
  if (!/^https:\/\/(www\.)?instagram\.com\/(p|reel|tv)\/[\w-]+\/?/.test(url)) fields.url = "لینک پست اینستاگرام (https://www.instagram.com/p/…)";
  const up = await saveUpload(fd.get("image"), "insta");
  if (up.error) fields.image = up.error; else if (!up.url) fields.image = "تصویر پست را انتخاب کنید";
  if (Object.keys(fields).length) return { error: "لطفاً خطاها را برطرف کنید", fields };
  addInstaPost({ image: up.url!, url, caption: s(fd, "caption", 300) });
  touchPublic();
  return { ok: "پست اضافه شد" };
}
export async function instaPostAction(fd: FormData) {
  await requireAdmin();
  const id = Number(fd.get("id")), op = String(fd.get("op"));
  if (op === "delete") deleteInstaPost(id); else setInstaHidden(id, op === "hide");
  touchPublic();
  revalidatePath(`${adminBase()}/social`);
}
export async function syncInstaAction(): Promise<FormState> {
  await requireAdmin();
  const r = await syncInstagram();
  touchPublic();
  return r.error ? { error: r.error } : { ok: r.added ? `${r.added.toLocaleString("fa-IR")} پست جدید وارد شد` : "پست جدیدی نبود" };
}

/* ---------------- eNamad / Samandehi ---------------- */
export async function saveTrustAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const fields: Record<string, string> = {};
  const e = parseEnamad(String(fd.get("enamad") ?? "").slice(0, 3000));
  const sm = parseSamandehi(String(fd.get("samandehi") ?? "").slice(0, 3000));
  const meta = s(fd, "enamadMeta", 120).replace(/^.*content=["']?([^"'\s>]+).*$/i, "$1");
  if (e === "invalid") fields.enamad = "کد اینماد شناخته نشد؛ کل کدی را که اینماد داده (یا لینک trustseal.enamad.ir) بچسبانید";
  if (sm === "invalid") fields.samandehi = "کد ساماندهی شناخته نشد؛ کل کد img را که سایت ساماندهی داده بچسبانید";
  if (meta && !/^[A-Za-z0-9_-]{3,100}$/.test(meta)) fields.enamadMeta = "فقط کد (حروف و عدد) یا خود تگ meta";
  if (Object.keys(fields).length) return { error: "لطفاً خطاها را برطرف کنید", fields };
  saveTrustBadges({ enamad: e as { id: string; code: string } | null, samandehi: sm as { verify: string; logo: string } | null, enamadMeta: meta });
  touchPublic();
  return { ok: "ذخیره شد" };
}

/* ---------------- SMS panel ---------------- */
export async function saveSmsAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const cur = smsConfig(), fields: Record<string, string> = {};
  const provider = s(fd, "provider", 20) as ProviderId;
  if (!SMS_PROVIDERS.some((x) => x.id === provider)) return { error: "پنل پیامک را انتخاب کنید" };
  const creds: SmsConfig["creds"] = {};
  for (const x of SMS_PROVIDERS) {
    if (x.id === "console") continue;
    const key = s(fd, `apiKey_${x.id}`, 300), sender = s(fd, `sender_${x.id}`, 30).replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[\s-]/g, "");
    if (key && !/^[\x21-\x7e]{8,300}$/.test(key)) fields[`apiKey_${x.id}`] = "کلید معتبر نیست";
    if (sender && !/^\+?\d{4,20}$/.test(sender)) fields[`sender_${x.id}`] = "فقط عدد";
    const apiKey = fd.get(`clearKey_${x.id}`) === "on" ? "" : key || cur.creds[x.id]?.apiKey || "";
    if (apiKey || sender) creds[x.id] = { apiKey, sender };
  }
  const adminPhones = s(fd, "adminPhones", 200).replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
  if (adminPhones && adminPhones.split(/[\s,،]+/).filter(Boolean).some((p) => !/^09\d{9}$/.test(p))) fields.adminPhones = "شماره‌ها را با ۰۹ و با کاما جدا کنید";
  const messages = {} as SmsConfig["messages"];
  for (const t of SMS_TYPES) {
    const k = t.kind, mode = s(fd, `mode_${k}`, 10) === "text" ? "text" : "pattern";
    const text = String(fd.get(`text_${k}`) ?? "").replace(/\r/g, "").trim().slice(0, 500);
    const template = fd.has(`template_${k}`) ? s(fd, `template_${k}`, 60) : cur.messages[k].template;
    if (!text) fields[`text_${k}`] = "متن خالی است";
    if (template && !/^[\w.-]{1,60}$/.test(template)) fields[`template_${k}`] = "فقط حروف انگلیسی، عدد، - و _";
    if (template && mode === "pattern" && (provider === "smsir" || provider === "melipayamak") && !/^\d+$/.test(template)) fields[`template_${k}`] = "در این پنل شناسه قالب عدد است";
    messages[k] = { enabled: t.required ? true : fd.get(`enabled_${k}`) === "on", mode, template, text };
  }
  if (Object.keys(fields).length) return { error: "لطفاً خطاها را برطرف کنید", fields };
  saveSmsConfig({ provider, creds, adminPhones, messages });
  revalidatePath(`${adminBase()}/sms`);
  return { ok: "تنظیمات پیامک ذخیره شد" };
}

const smsTests: number[] = [];
export async function testSmsAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const kind = s(fd, "kind", 20) as SmsKind, t = SMS_TYPES.find((x) => x.kind === kind);
  const phone = s(fd, "phone", 20).replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d))).replace(/[\s-]/g, "").replace(/^\+98/, "0");
  if (!t) return { error: "نوع پیامک نامعتبر است" };
  if (!/^09\d{9}$/.test(phone)) return { error: "شماره موبایل نامعتبر است", fields: { phone: "۰۹…" } };
  const now = Date.now(); while (smsTests.length && smsTests[0] < now - 60_000) smsTests.shift();
  if (smsTests.length >= 6) return { error: "حداکثر ۶ پیامک آزمایشی در دقیقه" };
  smsTests.push(now);
  const r = await sendSms(kind, phone, Object.fromEntries(t.vars.map((v) => [v.key, v.sample])), { test: true });
  revalidatePath(`${adminBase()}/sms`);
  return r.ok ? { ok: `پیامک آزمایشی «${t.label}» ارسال شد ✓` } : { error: `ارسال نشد: ${r.error}` };
}

/* ---------------- payment gateway keys ---------------- */
export async function savePaymentsAction(_: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const cur = paymentConfig(), fields: Record<string, string> = {};
  const printable = (v: string) => !/[^\x20-\x7e]/.test(v);

  /** Masked field: an empty input keeps the stored value; the checkbox wipes it. */
  const keep = (name: string, current: string) => {
    const typed = s(fd, name, 300);
    if (!typed) return fd.get(`clear_${name}`) === "on" ? "" : current;
    if (!printable(typed)) fields[name] = "فقط حروف و نشانه‌های انگلیسی";
    return typed;
  };
  /** Visible field: empty means "fall back to .env.local / default". */
  const plain = (name: string, max = 200) => s(fd, name, max);
  const url = (name: string) => {
    const v = plain(name, 300).replace(/\/+$/, "");
    if (v && !/^https?:\/\/[^\s]+$/i.test(v)) fields[name] = "نشانی باید با http:// یا https:// شروع شود";
    return v;
  };
  const id = (name: string) => {
    const v = plain(name, 200);
    if (v && !printable(v)) fields[name] = "فقط حروف و نشانه‌های انگلیسی";
    return v;
  };

  /* ZarinPal */
  const merchantId = keep("zarinpal_merchantId", cur.zarinpal.merchantId);
  if (merchantId && !/^[0-9a-f-]{36}$/i.test(merchantId)) fields.zarinpal_merchantId = "مرچنت‌کد ۳۶ کاراکتری (UUID) زرین‌پال";

  /* Snapp Pay / Torob Pay share the same credential shape */
  const bnpl = (key: "snapppay" | "torobpay"): BnplCreds => ({
    baseUrl: url(`${key}_baseUrl`),
    clientId: id(`${key}_clientId`),
    clientSecret: keep(`${key}_clientSecret`, cur[key].clientSecret),
    username: id(`${key}_username`),
    password: keep(`${key}_password`, cur[key].password),
  });
  const snapppay = bnpl("snapppay"), torobpay = bnpl("torobpay");

  if (Object.keys(fields).length) return { error: "لطفاً خطاها را برطرف کنید", fields };

  savePaymentConfig({
    zarinpal: { merchantId, sandbox: fd.get("zarinpal_sandbox") === "on" },
    snapppay,
    torobpay,
    enabled: GATEWAY_ORDER.filter((g) => fd.get(`enabled_${g}`) === "on"),
  });
  revalidatePath(`${adminBase()}/integrations`);
  revalidatePath("/checkout");
  return { ok: "کلیدهای درگاه‌ها ذخیره شد" };
}
