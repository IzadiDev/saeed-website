import type { Metadata } from "next";
import { WishlistView } from "./WishlistView";

export const metadata: Metadata = { title: "علاقه‌مندی‌ها", robots: { index: false } };

export default function Wishlist() {
  return <WishlistView />;
}
