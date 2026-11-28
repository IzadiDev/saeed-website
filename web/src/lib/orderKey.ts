import "server-only";
import { createHmac } from "node:crypto";

/** Unguessable view key so order pages (which show name/address) aren't enumerable. */
const secret = () => process.env.ORDER_SECRET || "dev-only-order-secret";
export const orderKey = (id: string) => createHmac("sha256", secret()).update(id).digest("base64url").slice(0, 16);
export const orderPath = (id: string) => `/order/${id}?k=${orderKey(id)}`;
