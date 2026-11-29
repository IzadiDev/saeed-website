import { NextResponse, type NextRequest } from "next/server";
import { CATEGORY_SEO, type Category } from "./data/catalog";
import { ADMIN_GATE_HEADER, ADMIN_INTERNAL, adminPath } from "./lib/admin/config";
import { gateToken } from "./lib/admin/gate";
import { TOROB_CLID_COOKIE } from "./lib/torob/clid";
import { isVisitorId, newVisitorId, VISITOR_COOKIE } from "./lib/visitor";

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const secret = adminPath();
  const token = await gateToken(secret, process.env.ADMIN_SESSION_SECRET || "");

  /* ---- Admin: reachable ONLY through the secret ADMIN_PATH ----
     /<secret>/…   → rewritten to the internal /admin-gate/… with a signed gate header
     /admin-gate/… → 404 when requested directly */
  if (pathname === ADMIN_INTERNAL || pathname.startsWith(`${ADMIN_INTERNAL}/`)) {
    /* Our own rewrite re-enters the proxy carrying the gate token; a direct hit
       (or a forged value) has no valid token and gets 404. */
    if (token && req.headers.get(ADMIN_GATE_HEADER) === token) return NextResponse.next();
    return new NextResponse("Not Found", { status: 404 });
  }
  if (secret && token && (pathname === `/${secret}` || pathname.startsWith(`/${secret}/`))) {
    const url = req.nextUrl.clone();
    url.pathname = ADMIN_INTERNAL + pathname.slice(secret.length + 1);
    const h = new Headers(req.headers);
    h.set(ADMIN_GATE_HEADER, token);
    const res = NextResponse.rewrite(url, { request: { headers: h } });
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    res.headers.set("Cache-Control", "no-store");
    res.headers.set("Referrer-Policy", "no-referrer"); // don't leak the secret path in Referer
    return res;
  }

  /* ---- category keys used in code (/category/hair …) → the real landing page.
     301 at the edge so old English links never reach (and 404 in) the page. ---- */
  const alias = /^\/category\/(hair|skin|makeup|health)\/?$/i.exec(pathname);
  if (alias) {
    const url = req.nextUrl.clone();
    url.pathname = `/category/${CATEGORY_SEO[alias[1].toLowerCase() as Category].slug}`;
    return NextResponse.redirect(url, 301);
  }

  const res = NextResponse.next();
  const secure = req.nextUrl.protocol === "https:";
  /* ---- funnel: an anonymous id for one browser, so the report can count people
          rather than page hits (httpOnly: no page script reads it) ---- */
  if (!isVisitorId(req.cookies.get(VISITOR_COOKIE)?.value))
    res.cookies.set(VISITOR_COOKIE, newVisitorId(), { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 365 * 24 * 60 * 60 });
  /* ---- Torob click attribution: keep ?torob_clid for 7 days ---- */
  const clid = req.nextUrl.searchParams.get("torob_clid");
  if (clid && clid.length <= 200 && /^[\w-]+$/.test(clid))
    res.cookies.set(TOROB_CLID_COOKIE, clid, { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 7 * 24 * 60 * 60 });
  /* ---- invite-a-friend: keep ?ref for 30 days (first invite wins) ---- */
  const ref = req.nextUrl.searchParams.get("ref");
  if (ref && /^[A-Za-z0-9]{4,12}$/.test(ref) && !req.cookies.get("ref"))
    res.cookies.set("ref", ref.toUpperCase(), { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: 30 * 24 * 60 * 60 });
  return res;
}

export const config = {
  matcher: ["/((?!api|torob_api|_next/static|_next/image|products|fonts|media|icons|favicon.svg|sw.js|manifest.webmanifest).*)"],
};
