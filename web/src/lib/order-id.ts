import "server-only";
import { randomBytes } from "node:crypto";

/* Order numbers: "SS" + 10 base-36 characters = 12 characters. The gateways
   require an id longer than 10 characters containing at least one letter, so
   the shape must not shrink.

   All 10 characters are random (~48 bits). The previous scheme spent 6 of them
   on a millisecond clock, leaving 4 hex characters shared by every order placed
   in the same millisecond — two checkouts in one tick would fail on the orders
   primary key. */

const PREFIX = "SS";

export function newOrderId(): string {
  const n = BigInt(`0x${randomBytes(8).toString("hex")}`); // 64 random bits
  return PREFIX + n.toString(36).toUpperCase().slice(-10).padStart(10, "0");
}
