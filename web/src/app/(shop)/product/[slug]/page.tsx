import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { CATS } from "@/data/catalog";
import { ProductArt } from "@/components/ProductArt";
import { ProductActions } from "@/components/ProductActions";
import { Countdown } from "@/components/Countdown";
import { FunnelView } from "@/components/Funnel";
import { NotifyMe, WishButton } from "@/components/Wish";
import { currentCustomer } from "@/lib/customers";
import { socialSettings, waNumber } from "@/lib/social";
import { Stars } from "@/components/Stars";
import { discount, fa, toman } from "@/lib/format";
import { getProductBySlug, getProducts } from "@/lib/products";
import { approvedReviews } from "@/lib/reviews";
import { categoryPath, findRedirect } from "@/lib/seo";
import { abs } from "@/lib/site";
import { encodePath, decodeParam, productPath } from "@/lib/slug";
import { skuFor } from "@/lib/sku";

type Props = { params: Promise<{ slug: string }> };
const load = async (props: Props) => getProductBySlug(decodeParam((await props.params).slug));

export async function generateMetadata(props: Props): Promise<Metadata> {
  const p = await load(props);
  if (!p) return {};
  return {
    title: p.metaTitle || p.name,
    description: p.metaDescription || p.desc,
    alternates: { canonical: productPath(p) },
    openGraph: { type: "website", title: p.metaTitle || p.name, description: p.metaDescription || p.desc, images: p.img ? [p.img] : undefined },
  };
}

export default async function ProductPage(props: Props) {
  const raw = decodeParam((await props.params).slug);
  const p = await load(props);
  if (!p) {
    const to = findRedirect(`/product/${raw}`);
    if (to) permanentRedirect(encodePath(to));
    notFound();
  }
  if (raw !== p.slug && p.slug) permanentRedirect(encodePath(productPath(p))); // /product/12 → /product/{slug}
  const off = discount(p.price, p.old);
  const related = getProducts().filter((x) => x.cat === p.cat && x.id !== p.id).slice(0, 4);
  const reviews = approvedReviews(p.id);
  const url = abs(productPath(p));
  const jsonLd = [{
    "@context": "https://schema.org", "@type": "Product", name: p.name, description: p.desc, sku: skuFor(p.id),
    image: p.img ? [abs(p.img)] : undefined, category: CATS[p.cat],
    offers: { "@type": "Offer", url, priceCurrency: "IRR", price: p.price * 10, ...(p.saleEnds ? { priceValidUntil: p.saleEnds.slice(0, 10) } : {}),
      availability: p.soon ? "https://schema.org/PreOrder" : p.out ? "https://schema.org/OutOfStock" : "https://schema.org/InStock" },
    ...(p.rating ? {
      aggregateRating: { "@type": "AggregateRating", ratingValue: p.rating.avg, reviewCount: p.rating.count, bestRating: 5, worstRating: 1 },
      review: reviews.slice(0, 5).map((r) => ({ "@type": "Review", author: { "@type": "Person", name: r.author }, datePublished: r.createdAt.slice(0, 10), reviewBody: r.body, reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5 } })),
    } : {}),
  }, {
    "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "خانه", item: abs("/") },
      { "@type": "ListItem", position: 2, name: CATS[p.cat], item: abs(categoryPath(p.cat)) },
      { "@type": "ListItem", position: 3, name: p.name, item: url },
    ],
  }];

  const soc = socialSettings();
  const ask = soc.whatsapp ? `https://wa.me/${waNumber(soc.whatsapp)}?text=${encodeURIComponent(`${soc.greeting}\nدرباره «${p.name}» سوال داشتم:\n${url}`)}` : null;
  return (
    <main className="page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <FunnelView step="product" subject={p.id} />
      <nav className="crumbs"><Link href="/">خانه</Link> / <Link href={categoryPath(p.cat)}>{CATS[p.cat]}</Link> / <span>{p.name}</span></nav>
      <section className="pd">
        <div className={`pd-art qv-art ${p.img ? "photo" : ""}`} style={{ ["--glow" as string]: p.glow }}>
          {/* the LCP element of this page: fetched first, and sized for the column it fills */}
          <ProductArt p={p} sizes="(max-width: 760px) 92vw, 520px" priority />
          <WishButton id={p.id} name={p.name} />
          {p.soon ? <span className="badge soon">به‌زودی</span> : p.out ? <span className="badge out">ناموجود</span> : off > 0 && <span className={`badge ${p.saleEnds ? "deal" : ""}`}>{p.saleEnds ? "⚡ " : ""}{fa(off)}٪</span>}
        </div>
        <div className="pd-info">
          <Link href={categoryPath(p.cat)} className="p-cat">{CATS[p.cat]}</Link>
          <h1>{p.name}</h1>
          {p.rating && <a href="#reviews" className="pd-rating"><Stars value={p.rating.avg} /> <b>{fa(p.rating.avg)}</b> <span>({fa(p.rating.count)} نظر خریداران)</span></a>}
          <p className="qv-desc">{p.desc}</p>
          {ask && <a className="pd-ask" href={ask} target="_blank" rel="noreferrer">💬 سوالی درباره این محصول دارید؟ <b>در واتساپ بپرسید</b></a>}
          <ul className="qv-perks"><li>✦ ضمانت اصالت کالا</li><li>✦ ارسال به سراسر ایران</li><li>✦ پرداخت امن کارت بانکی یا اقساطی با ترب‌پی و اسنپ‌پی</li></ul>
          {p.saleEnds && !p.out && !p.soon && <div className="deal-bar"><span className="deal-tag">⚡ شگفت‌انگیز</span><Countdown ends={p.saleEnds} label="پایان تا" /></div>}
          <div className="qv-price">{p.old && <s>{toman(p.old)}</s>}<b>{toman(p.price)}</b></div>
          {!p.out && !p.soon && p.stock != null && p.stock <= (p.lowStock ?? 3) && <p className="low-stock big">🔥 فقط {fa(p.stock)} عدد در انبار باقی مانده است</p>}
          <ProductActions p={p} />
          {(p.out || p.soon) ? <NotifyMe productId={p.id} soon={p.soon} phone={(await currentCustomer())?.phone ?? ""} /> : <p className="pd-installment">یا {toman(Math.ceil(p.price / 4 / 1000) * 1000)} × ۴ قسط، بدون ضامن</p>}
        </div>
      </section>

      <section className="section pd-reviews" id="reviews" style={{ paddingTop: 80 }}>
        <h2 style={{ fontSize: 28, marginBottom: 20 }}>نظر <em>خریداران</em></h2>
        {reviews.length === 0 ? (
          <p className="muted">هنوز نظری ثبت نشده است. خریداران این محصول پس از تحویل سفارش می‌توانند از «حساب کاربری» نظر خود را ثبت کنند.</p>
        ) : (
          <div className="reviews">
            <div className="rv-summary glass-card"><b>{fa(p.rating!.avg)}</b><Stars value={p.rating!.avg} /><span>از {fa(p.rating!.count)} نظر</span><small>✓ فقط خریداران تأییدشده</small></div>
            <ul className="rv-list">
              {reviews.map((r) => (
                <li key={r.id} className="glass-card">
                  <div className="rv-head"><b>{r.author}</b><span className="rv-buyer">✓ خریدار</span><Stars value={r.rating} /><time>{new Date(r.createdAt).toLocaleDateString("fa-IR")}</time></div>
                  <p>{r.body}</p>
                  {r.reply && <p className="rv-reply"><b>پاسخ فروشگاه:</b> {r.reply}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {related.length > 0 && (
        <section className="section" style={{ paddingTop: 60 }}>
          <h2 style={{ fontSize: 28, marginBottom: 24 }}>محصولات <em>مرتبط</em></h2>
          <div className="grid">
            {related.map((r) => (
              <Link key={r.id} href={productPath(r)} className="p-card" style={{ ["--glow" as string]: r.glow }}>
                <div className={`p-art ${r.img ? "photo" : ""}`}><ProductArt p={r} /></div>
                <h3 className="p-name" style={{ marginTop: 12 }}>{r.name}</h3>
                <div className="p-price"><b>{fa(r.price)}</b><small>تومان</small></div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
