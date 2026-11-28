"use client";
import { useMemo, useState } from "react";
import type { Product } from "@/data/catalog";
import { fa, toman } from "@/lib/format";

const BGS: [string, string][] = [
  ["سبز مورینگا", "linear-gradient(160deg,#3b4a2f,#1a2014 70%)"],
  ["آلویی", "linear-gradient(160deg,#5a2f3a,#211017 70%)"],
  ["طلایی", "linear-gradient(160deg,#6b5132,#22180f 70%)"],
  ["سرمه‌ای", "linear-gradient(160deg,#2c3a5a,#10141f 70%)"],
  ["رز", "linear-gradient(160deg,#7a4655,#2a141b 70%)"],
];

/** Pick products for a bundle; shows the live "sum vs bundle price" saving. */
export function PackBuilder({ products, selected, price, bg, err }: {
  products: Product[]; selected: number[]; price?: number; bg?: string; err?: React.ReactNode;
}) {
  const [ids, setIds] = useState<number[]>(selected);
  const [p, setP] = useState(price ? String(price) : "");
  const [bgSel, setBg] = useState(bg ?? BGS[0][1]);
  const sum = useMemo(() => ids.reduce((s, id) => s + (products.find((x) => x.id === id)?.price ?? 0), 0), [ids, products]);
  const priceNum = Number(p.replace(/[^\d]/g, ""));
  const save = sum && priceNum && priceNum < sum ? Math.round((1 - priceNum / sum) * 100) : 0;
  const toggle = (id: number) => setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  return (
    <>
      <div className="adm-field"><span>محصولات داخل پکیج</span>
        <div className="adm-picker">
          {products.map((x) => (
            <label key={x.id} className={`adm-pick ${ids.includes(x.id) ? "on" : ""} ${x.out ? "warn" : ""}`}>
              <input type="checkbox" name="ids" value={x.id} checked={ids.includes(x.id)} onChange={() => toggle(x.id)} />
              <span>{x.name}</span><small>{fa(x.price)}{x.out ? " · ناموجود" : ""}</small>
            </label>
          ))}
        </div>
        {err}
      </div>
      <div className="adm-pack-calc">
        <div><span>جمع قیمت جداگانه</span><b>{toman(sum)}</b></div>
        <label className="adm-field"><span>قیمت پکیج (تومان)</span><input name="price" inputMode="numeric" dir="ltr" value={p} onChange={(e) => setP(e.target.value)} required /></label>
        <div><span>صرفه‌جویی مشتری</span><b className={save ? "ok" : ""}>{save ? `${fa(save)}٪ (${toman(sum - priceNum)})` : "—"}</b></div>
      </div>
      <div className="adm-field"><span>رنگ کارت</span>
        <div className="adm-swatches">
          {BGS.map(([name, v]) => (
            <label key={v} className={`adm-swatch ${bgSel === v ? "on" : ""}`} style={{ background: v }} title={name}>
              <input type="radio" name="bg" value={v} checked={bgSel === v} onChange={() => setBg(v)} />
            </label>
          ))}
        </div>
      </div>
    </>
  );
}
