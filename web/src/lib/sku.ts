/* One SKU format for every export: the marketplace CSV and the product page's
   JSON-LD must quote the same code, or sellers see a SKU Google doesn't know.
   SS-{0000} — Summerskin, zero-padded to four digits. */

const SKU_PREFIX = "SS";

export function skuFor(id: number): string {
  return `${SKU_PREFIX}-${String(id).padStart(4, "0")}`;
}
