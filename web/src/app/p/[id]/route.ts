import { permanentRedirect } from "next/navigation";
import { getProduct } from "@/lib/products";
import { encodePath, productPath } from "@/lib/slug";

/** Short product link for SMS: /p/12 → /product/<persian-slug> */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const p = /^\d+$/.test(id) ? getProduct(Number(id)) : null;
  permanentRedirect(p ? encodePath(productPath(p)) : "/");
}
