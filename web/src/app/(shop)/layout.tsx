import { CatalogProvider } from "@/components/Catalog";
import { CartDrawer, CursorGlow, Footer, Nav, Toast } from "@/components/Sections";
import { StoreProvider } from "@/lib/store";
import { getProducts } from "@/lib/products";
import { getPacks } from "@/lib/packs";
import { BRAND } from "@/data/catalog";
import { ContactWidget } from "@/components/Contact";
import { Pwa } from "@/components/Pwa";
import { socialSettings } from "@/lib/social";
import { abs } from "@/lib/site";
import type { Metadata } from "next";
import { enamadLink, enamadLogo, trustBadges } from "@/lib/trust";

const siteLd = JSON.stringify([
  { "@context": "https://schema.org", "@type": "OnlineStore", name: BRAND, url: abs("/"), logo: abs("/favicon.svg"),
    description: "فروشگاه تخصصی مراقبت پوست، محصولات ضدریزش مو و آرایشی", areaServed: "IR", currenciesAccepted: "IRR",
    paymentAccepted: "کارت بانکی شتاب، ترب‌پی، اسنپ‌پی" },
  { "@context": "https://schema.org", "@type": "WebSite", name: BRAND, url: abs("/"), inLanguage: "fa-IR",
    potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${abs("/search")}?q={search_term_string}` }, "query-input": "required name=search_term_string" } },
]).replace(/</g, "\\u003c");

// Catalog is edited live in the admin panel → render per request.
export const dynamic = "force-dynamic";

/** eNamad's site-ownership check: <meta name="enamad" content="…"> */
export function generateMetadata(): Metadata {
  const m = trustBadges().enamadMeta;
  return m ? { other: { enamad: m } } : {};
}

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  const social = socialSettings();
  const t = trustBadges();
  const trust = { enamad: t.enamad ? { href: enamadLink(t.enamad), img: enamadLogo(t.enamad) } : null, samandehi: t.samandehi };
  return (
    <CatalogProvider products={getProducts()} packs={getPacks()}>
      <StoreProvider>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: siteLd }} />
        <CursorGlow />
        <Nav />
        {children}
        <Footer social={social} trust={trust} />
        <ContactWidget s={social} />
        <Pwa />
        <CartDrawer />
        <Toast />
      </StoreProvider>
    </CatalogProvider>
  );
}
