/* Anonymous visitor id for the purchase funnel. Deliberately free of
   server-only/database imports: proxy.ts sets the cookie, the API route reads it.
   Nothing about the person is stored with it — no IP, no phone, no cart. */

export const VISITOR_COOKIE = "ss_v";
const SHAPE = /^[A-Za-z0-9_-]{8,64}$/;

export const isVisitorId = (v: unknown): v is string => typeof v === "string" && SHAPE.test(v);

/** 122 bits of randomness, cookie-safe alphabet (randomUUID without the dashes). */
export const newVisitorId = () => crypto.randomUUID().replace(/-/g, "");
