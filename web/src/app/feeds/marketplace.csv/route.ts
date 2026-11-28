import { marketplaceCsv, saveMarketplaceCsv } from "@/lib/marketplace";

export const dynamic = "force-dynamic";

export function GET() {
  const csv = marketplaceCsv();
  try {
    saveMarketplaceCsv(csv); // keeps data/marketplace-products.csv identical to what we serve
  } catch (e) {
    console.error("[marketplace] could not write the CSV copy to disk:", e);
  }
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="summerskin-products.csv"' },
  });
}
