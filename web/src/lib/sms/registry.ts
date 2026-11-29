/* Every SMS the shop sends, its variables and default wording.
   Shared by the admin page (preview, chips) and the sender. */

export type SmsKind = "otp" | "order_paid" | "status" | "restock" | "cart" | "admin_order";
export interface SmsVar { key: string; label: string; sample: string }
export interface SmsType {
  kind: SmsKind; label: string; hint: string;
  vars: SmsVar[]; defaultText: string; defaultEnabled: boolean;
  /** cannot be switched off (login/verification) */
  required?: boolean;
  /** marketing message → operators require an opt-out line ("لغو۱۱") */
  marketing?: boolean;
}

export const SMS_TYPES: SmsType[] = [
  { kind: "otp", label: "کد تأیید", hint: "ثبت‌نام، تأیید شماره و بازیابی رمز. اپراتورها کد تأیید را فقط از «پترن/قالب» یا خط خدماتی تحویل می‌دهند.",
    vars: [{ key: "code", label: "کد", sample: "482913" }], required: true, defaultEnabled: true,
    defaultText: "کد تأیید سامر اسکین: {code}\nاین کد را در اختیار کسی قرار ندهید." },
  { kind: "order_paid", label: "رسید پرداخت", hint: "بلافاصله پس از پرداخت موفق برای مشتری ارسال می‌شود.",
    vars: [{ key: "name", label: "نام", sample: "سارا" }, { key: "order", label: "شماره سفارش", sample: "SSNW8PPIA357" }, { key: "total", label: "مبلغ", sample: "۱٬۲۵۰٬۰۰۰" }, { key: "link", label: "لینک پیگیری", sample: "summerskin.ir/order/SSNW8PPIA357" }],
    defaultEnabled: true, defaultText: "{name} عزیز، سفارش {order} به مبلغ {total} تومان ثبت شد.\nپیگیری: {link}\nسامر اسکین" },
  { kind: "status", label: "تغییر وضعیت سفارش", hint: "وقتی در پنل وضعیت سفارش را تغییر می‌دهید (تأیید، ارسال، تحویل…).",
    vars: [{ key: "name", label: "نام", sample: "سارا" }, { key: "order", label: "شماره سفارش", sample: "SSNW8PPIA357" }, { key: "status", label: "وضعیت", sample: "تحویل پست شد" }, { key: "tracking", label: "کد رهگیری", sample: "1234567890123456789012" }],
    defaultEnabled: true, defaultText: "{name} عزیز، سفارش {order}: {status}\nکد رهگیری: {tracking}\nسامر اسکین" },
  { kind: "restock", label: "موجود شد", hint: "برای کسانی که «موجود شد خبرم کن» زده‌اند.", marketing: true,
    vars: [{ key: "product", label: "محصول", sample: "شامپو مورینگا" }, { key: "link", label: "لینک", sample: "summerskin.ir/p/1" }],
    defaultEnabled: true, defaultText: "«{product}» در سامر اسکین موجود شد!\nخرید: {link}\nلغو۱۱" },
  { kind: "cart", label: "یادآوری سبد خرید", hint: "برای کسانی که تا درگاه رفته‌اند ولی پرداخت نکرده‌اند.", marketing: true,
    vars: [{ key: "name", label: "نام", sample: "سارا" }, { key: "link", label: "لینک ادامه خرید", sample: "summerskin.ir/r/SSN…" }],
    defaultEnabled: true, defaultText: "{name} عزیز، سبد خریدتان در سامر اسکین منتظر شماست 🛍️\nادامه خرید: {link}\nلغو۱۱" },
  { kind: "admin_order", label: "اعلان سفارش جدید (به شما)", hint: "با هر پرداخت موفق به شماره(های) مدیر ارسال می‌شود.",
    vars: [{ key: "order", label: "شماره سفارش", sample: "SSNW8PPIA357" }, { key: "total", label: "مبلغ", sample: "۱٬۲۵۰٬۰۰۰" }, { key: "name", label: "مشتری", sample: "سارا" }, { key: "city", label: "شهر", sample: "شیراز" }],
    defaultEnabled: false, defaultText: "سفارش جدید {order}\n{name} — {city}\nمبلغ: {total} تومان" },
];
export const smsType = (k: SmsKind) => SMS_TYPES.find((t) => t.kind === k)!;

/** "{name} عزیز" + {name: "سارا"} → "سارا عزیز" (unknown variables are left visible). */
export const renderSms = (text: string, vars: Record<string, string>) => text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));

/** Parts an SMS will be split into (Persian = UCS-2: 70 chars, 67 per part when longer). */
export function smsParts(text: string) {
  const ucs2 = /[^\u0000-\u007f]/.test(text), n = [...text].length;
  const single = ucs2 ? 70 : 160, multi = ucs2 ? 67 : 153;
  return { chars: n, parts: n === 0 ? 0 : n <= single ? 1 : Math.ceil(n / multi), perPart: n <= single ? single : multi };
}

/* ---- providers (labels and what the admin must fill in) ---- */
export type ProviderId = "console" | "kavenegar" | "smsir" | "melipayamak" | "ippanel" | "ghasedak";
export interface ProviderInfo { id: ProviderId; name: string; site: string; keyLabel: string; senderLabel: string; patternHelp: string; templateLabel: string }
export const SMS_PROVIDERS: ProviderInfo[] = [
  { id: "kavenegar", name: "کاوه‌نگار", site: "https://panel.kavenegar.com", keyLabel: "API Key", senderLabel: "شماره خط ارسال (برای متن آزاد)", templateLabel: "نام قالب (template)",
    patternHelp: "در پنل کاوه‌نگار ← اعتبارسنجی ← قالب جدید؛ متغیرها به ترتیب %token% ، %token2% ، %token3% (متغیر چهارم: %token10%)." },
  { id: "smsir", name: "SMS.ir", site: "https://app.sms.ir", keyLabel: "کلید API (x-api-key)", senderLabel: "شماره خط ارسال", templateLabel: "شناسه قالب (عدد)",
    patternHelp: "در پنل SMS.ir ← ارسال سریع (Verify) ← قالب جدید؛ نام پارامترها را با حروف بزرگ و همین‌ها بسازید: CODE ، NAME ، ORDER ، TOTAL ، LINK (وضعیت: STATUS ، TRACKING — موجود شد: PRODUCT)." },
  { id: "melipayamak", name: "ملی پیامک", site: "https://console.melipayamak.com", keyLabel: "کلید کنسول (API Key)", senderLabel: "شماره خط ارسال", templateLabel: "کد متن (bodyId)",
    patternHelp: "در کنسول ملی پیامک ← خدماتی اشتراکی ← متن جدید؛ متغیرها به ترتیب {0} ، {1} ، {2} …" },
  { id: "ippanel", name: "فراز اس‌ام‌اس / IPPanel", site: "https://ippanel.com", keyLabel: "API Key", senderLabel: "شماره خط ارسال (برای پترن هم لازم است)", templateLabel: "کد پترن",
    patternHelp: "در پنل ← پترن جدید؛ متغیرها را با همین نام‌ها بسازید: %code% ، %name% ، %order% …" },
  { id: "ghasedak", name: "قاصدک", site: "https://ghasedak.me", keyLabel: "API Key", senderLabel: "شماره خط ارسال", templateLabel: "نام قالب",
    patternHelp: "در پنل قاصدک ← قالب اعتبارسنجی؛ متغیرها به ترتیب %param1% ، %param2% ، %param3% …" },
  { id: "console", name: "حالت آزمایشی (بدون ارسال)", site: "", keyLabel: "", senderLabel: "", templateLabel: "",
    patternHelp: "پیامک واقعی ارسال نمی‌شود؛ متن در گزارش پایین همین صفحه و لاگ سرور نوشته می‌شود." },
];
