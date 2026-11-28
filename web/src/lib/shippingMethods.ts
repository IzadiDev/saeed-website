/* Shipping methods (editable in Admin → ارسال) and the price/ETA rules.
   Pure code: the checkout shows prices in the browser and the server
   recomputes them with the same function. */

export const PROVINCES = [
  "تهران", "البرز", "اصفهان", "فارس", "خراسان رضوی", "آذربایجان شرقی", "آذربایجان غربی", "اردبیل", "ایلام", "بوشهر",
  "چهارمحال و بختیاری", "خراسان جنوبی", "خراسان شمالی", "خوزستان", "زنجان", "سمنان", "سیستان و بلوچستان", "قزوین", "قم",
  "کردستان", "کرمان", "کرمانشاه", "کهگیلویه و بویراحمد", "گلستان", "گیلان", "لرستان", "مازندران", "مرکزی", "هرمزگان", "همدان", "یزد",
] as const;

export interface ShipMethod {
  id: string;
  name: string;
  /** shown on the order and used for tracking links */
  carrier: string;
  desc: string;
  active: boolean;
  /** where it is offered: whole country, the shop's province, or the shop's city */
  scope: "all" | "province" | "city";
  /** price (Toman) inside the shop's province / to other provinces */
  priceIn: number;
  priceOut: number;
  /** free when the items total reaches this (null = never) */
  freeOver: number | null;
  /** business days after dispatch [min, max] */
  etaIn: [number, number];
  etaOut: [number, number];
}
export interface ShippingSettings { originProvince: string; originCity: string; prepDays: number; methods: ShipMethod[] }

export const DEFAULT_SHIPPING: ShippingSettings = {
  originProvince: "تهران", originCity: "تهران", prepDays: 1,
  methods: [
    { id: "post", name: "پست پیشتاز", carrier: "پست پیشتاز", desc: "ارسال به سراسر ایران با کد رهگیری", active: true, scope: "all", priceIn: 70_000, priceOut: 90_000, freeOver: 2_000_000, etaIn: [1, 2], etaOut: [2, 4] },
    { id: "tipax", name: "تیپاکس", carrier: "تیپاکس", desc: "سریع‌تر، تحویل درِ منزل", active: true, scope: "all", priceIn: 120_000, priceOut: 160_000, freeOver: null, etaIn: [1, 1], etaOut: [1, 3] },
    { id: "courier", name: "پیک موتوری", carrier: "پیک شهری", desc: "تحویل همان روز یا روز بعد، فقط داخل شهر", active: true, scope: "city", priceIn: 60_000, priceOut: 60_000, freeOver: null, etaIn: [0, 1], etaOut: [0, 1] },
    { id: "pickup", name: "تحویل حضوری", carrier: "تحویل حضوری", desc: "دریافت از فروشگاه بعد از هماهنگی تلفنی", active: false, scope: "city", priceIn: 0, priceOut: 0, freeOver: null, etaIn: [0, 0], etaOut: [0, 0] },
  ],
};

const n = (s: string) => s.replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\s‌]+/g, "").trim();
export const sameProvince = (a: string, b: string) => !!a && !!b && n(a) === n(b);
/** City match that tolerates "تهران", "شهر تهران", "تهران، منطقه ۵"… */
export const sameCity = (a: string, b: string) => { const x = n(a), y = n(b); return !!x && !!y && (x === y || x.startsWith(y) || x.includes(y)); };

export interface Quote { id: string; name: string; desc: string; carrier: string; price: number; free: boolean; eta: [number, number]; freeOver: number | null; inProvince: boolean; /** packing days to add (parcel carriers only; couriers and pickup are same-day) */ prep: number }

/** Methods available for a destination, with their price for this cart. */
export function quoteAll(s: ShippingSettings, dest: { province: string; city: string }, itemsTotal: number, freeShipping = false): Quote[] {
  const inProv = sameProvince(dest.province, s.originProvince);
  const inCity = inProv && sameCity(dest.city, s.originCity);
  return s.methods.filter((m) => m.active && (m.scope === "all" || (m.scope === "province" && inProv) || (m.scope === "city" && inCity))).map((m) => {
    const base = inProv ? m.priceIn : m.priceOut;
    const free = freeShipping || base === 0 || (m.freeOver != null && itemsTotal >= m.freeOver);
    return { id: m.id, name: m.name, desc: m.desc, carrier: m.carrier, price: free ? 0 : base, free, eta: inProv ? m.etaIn : m.etaOut, freeOver: m.freeOver, inProvince: inProv, prep: m.scope === "all" ? s.prepDays : 0 };
  });
}

/** "۲ تا ۴ روز کاری" style label (after `prep` days of packing). */
export function etaLabel(eta: [number, number], prep: number): string {
  const fa = (x: number) => x.toLocaleString("fa-IR");
  const [a, b] = [eta[0] + prep, eta[1] + prep];
  if (b === 0) return "همان روز";
  if (a === b) return a === 1 ? "۱ روز کاری" : `${fa(a)} روز کاری`;
  return a === 0 ? `همان روز تا ${fa(b)} روز کاری` : `${fa(a)} تا ${fa(b)} روز کاری`;
}
