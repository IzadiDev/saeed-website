import Link from "next/link";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { fa, toman } from "@/lib/format";
import { getPacks } from "@/lib/packs";
import { getProducts } from "@/lib/products";
import { movePackAction } from "../actions";
import { Shell } from "../Shell";

export default async function Packs() {
  await requireAdmin();
  const base = adminBase();
  const packs = getPacks({ includeHidden: true });
  const products = new Map(getProducts({ includeHidden: true }).map((p) => [p.id, p]));
  return (
    <Shell active="/packs" title="پکیج‌ها" actions={<Link className="adm-btn primary" href={`${base}/packs/new`}>+ پکیج جدید</Link>}>
      <p className="adm-hint" style={{ marginBottom: 16 }}>پکیج‌ها به همین ترتیب در صفحه اصلی نمایش داده می‌شوند.</p>
      <div className="adm-packs">
        {packs.map((k, i) => {
          const sum = k.ids.reduce((s, id) => s + (products.get(id)?.price ?? 0), 0);
          const save = sum > k.price ? Math.round((1 - k.price / sum) * 100) : 0;
          return (
            <article key={k.id} className={`adm-pack ${k.hidden ? "dim" : ""}`} style={{ background: k.bg }}>
              <img src={k.img} alt="" />
              <div className="adm-pack-body">
                <div className="adm-row">{k.tag && <span className="adm-pill">{k.tag}</span>}{k.hidden && <span className="adm-pill">مخفی</span>}</div>
                <h3><Link href={`${base}/packs/${k.id}`}>{k.name}</Link></h3>
                <p>{k.ids.map((id) => products.get(id)?.name ?? `#${id}`).join(" + ")}</p>
                <div className="adm-row"><b>{toman(k.price)}</b>{save > 0 && <span className="adm-pill ok">{fa(save)}٪ صرفه‌جویی</span>}</div>
              </div>
              <div className="adm-pack-move">
                {i > 0 && <form action={movePackAction}><input type="hidden" name="id" value={k.id} /><input type="hidden" name="dir" value="up" /><button title="بالاتر">▲</button></form>}
                {i < packs.length - 1 && <form action={movePackAction}><input type="hidden" name="id" value={k.id} /><input type="hidden" name="dir" value="down" /><button title="پایین‌تر">▼</button></form>}
              </div>
            </article>
          );
        })}
      </div>
    </Shell>
  );
}
