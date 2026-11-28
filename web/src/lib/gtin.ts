/* GTIN / EAN barcodes: 8, 12 (UPC-A), 13 (EAN-13) or 14 digits, where the last
   digit is a mod-10 check digit over the rest (weights 3,1,3,1… from the right).
   Snapp Market matches items by this number, so a typo means a product that
   never sells there — validate before saving. */
export function gtinError(code: string): string | null {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return "بارکد باید ۸، ۱۲، ۱۳ یا ۱۴ رقم باشد";
  const digits = code.split("").map(Number);
  const check = digits.pop()!;
  const sum = digits.reverse().reduce((a, n, i) => a + n * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === check ? null : "رقم کنترل بارکد درست نیست — بارکد را دوباره بررسی کنید";
}

/** Strips spaces/dashes and Persian digits so pasted codes validate. */
export function normalizeGtin(raw: string): string {
  return raw
    .replace(/[\s-]/g, "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}
