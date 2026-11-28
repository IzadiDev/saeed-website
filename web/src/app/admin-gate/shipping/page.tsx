import { requireAdmin } from "@/lib/admin/auth";
import { db } from "@/lib/db";
import { fa, toman } from "@/lib/format";
import { PROVINCES, etaLabel } from "@/lib/shippingMethods";
import { shippingSettings } from "@/lib/shippingSettings";
import { saveShippingAction } from "../actions";
import { ActionForm, FieldError, Submit } from "../Forms";
import { Shell } from "../Shell";

const SCOPE = { all: "سراسر ایران", province: "فقط استان فروشگاه", city: "فقط شهر فروشگاه" } as const;

export default async function Shipping() {
  await requireAdmin();
  const s = shippingSettings();
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const use = new Map((db().prepare("SELECT shipping_method AS m, COUNT(*) AS n, SUM(shipping) AS fee FROM orders WHERE status = 'paid' AND paid_at > ? GROUP BY shipping_method").all(since) as { m: string; n: number; fee: number }[]).map((r) => [r.m, r]));
  const prov = db().prepare("SELECT province AS p, COUNT(*) AS n FROM orders WHERE status = 'paid' AND province IS NOT NULL GROUP BY province ORDER BY n DESC LIMIT 6").all() as { p: string; n: number }[];
  const n = (id: string, k: string, v: number | null, ph = "") => (
    <label className="adm-field"><span>{({ priceIn: "قیمت داخل استان", priceOut: "قیمت سایر استان‌ها", freeOver: "رایگان از (تومان)" } as Record<string, string>)[k]}</span>
      <input name={`${id}_${k}`} inputMode="numeric" dir="ltr" defaultValue={v ?? ""} placeholder={ph} /><FieldError name={`${id}_${k}`} /></label>
  );
  const eta = (id: string, k: "etaIn" | "etaOut", v: [number, number]) => (
    <div className="adm-field"><span>{k === "etaIn" ? "زمان رسیدن داخل استان (روز کاری)" : "زمان رسیدن سایر استان‌ها (روز کاری)"}</span>
      <div className="ship-eta"><input name={`${id}_${k}Min`} inputMode="numeric" defaultValue={v[0]} aria-label="حداقل" /><span>تا</span><input name={`${id}_${k}Max`} inputMode="numeric" defaultValue={v[1]} aria-label="حداکثر" /></div>
      <FieldError name={`${id}_${k}Max`} /></div>
  );
  return (
    <Shell active="/shipping" title="روش‌های ارسال">
      <ActionForm action={saveShippingAction} className="adm-form">
        <div className="adm-cols wide-main">
          <div>
            {s.methods.map((m) => {
              const u = use.get(m.id);
              return (
                <section key={m.id} className={`adm-card ship-card ${m.active ? "" : "off"}`}>
                  <div className="adm-card-head">
                    <label className="adm-check"><input type="checkbox" name={`${m.id}_active`} defaultChecked={m.active} /> <b>{m.name}</b></label>
                    <span className="adm-hint">{u ? `${fa(u.n)} سفارش در ۳۰ روز · ${toman(u.fee)} هزینه ارسال` : "بدون سفارش در ۳۰ روز اخیر"}</span>
                  </div>
                  <div className="adm-grid2">
                    <label className="adm-field"><span>نام نمایشی</span><input name={`${m.id}_name`} defaultValue={m.name} /><FieldError name={`${m.id}_name`} /></label>
                    <label className="adm-field"><span>محدوده</span><select name={`${m.id}_scope`} defaultValue={m.scope}>{Object.entries(SCOPE).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
                  </div>
                  <label className="adm-field"><span>توضیح کوتاه</span><input name={`${m.id}_desc`} defaultValue={m.desc} /></label>
                  <div className="adm-grid3">
                    {n(m.id, "priceIn", m.priceIn)}
                    {n(m.id, "priceOut", m.priceOut)}
                    {n(m.id, "freeOver", m.freeOver, "هرگز")}
                  </div>
                  <div className="adm-grid2">{eta(m.id, "etaIn", m.etaIn)}{eta(m.id, "etaOut", m.etaOut)}</div>
                  <small className="adm-hint">مشتری می‌بیند: «{m.name} — {etaLabel(m.etaIn, m.scope === "all" ? s.prepDays : 0)}» در استان شما{m.scope === "all" && <> و «{etaLabel(m.etaOut, s.prepDays)}» برای سایر استان‌ها</>}.</small>
                </section>
              );
            })}
          </div>
          <div className="adm-stack">
            <section className="adm-card">
              <h2>مبدأ ارسال</h2>
              <label className="adm-field"><span>استان فروشگاه</span><select name="originProvince" defaultValue={s.originProvince}>{PROVINCES.map((p) => <option key={p}>{p}</option>)}</select><FieldError name="originProvince" /></label>
              <label className="adm-field"><span>شهر فروشگاه</span><input name="originCity" defaultValue={s.originCity} /><FieldError name="originCity" /></label>
              <label className="adm-field"><span>زمان آماده‌سازی بسته (روز کاری، برای پست و تیپاکس)</span><input name="prepDays" inputMode="numeric" defaultValue={s.prepDays} /><FieldError name="prepDays" /></label>
              <p className="adm-hint">قیمت «داخل استان» برای مشتریان همین استان و «پیک / تحویل حضوری» فقط برای همین شهر نمایش داده می‌شود. جمعه‌ها در زمان رسیدن حساب نمی‌شوند.</p>
            </section>
            <section className="adm-card">
              <h2>استان‌های پرخرید</h2>
              {prov.length === 0 ? <p className="adm-hint">هنوز داده‌ای نیست.</p> : <ul className="adm-checks">{prov.map((r) => <li key={r.p} className="ok">{r.p} — {fa(r.n)} سفارش</li>)}</ul>}
            </section>
            <Submit>ذخیره روش‌های ارسال</Submit>
          </div>
        </div>
      </ActionForm>
    </Shell>
  );
}
