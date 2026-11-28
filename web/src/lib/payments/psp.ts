/** Torob `psp` value per gateway — Torob requires exactly "torobpay" for Torob Pay orders. */
const PSP: Record<string, string> = { torobpay: "torobpay", snapppay: "snapppay", zarinpal: "zarinpal", mock: "mock" };
export const getProviderPsp = (provider: string) => PSP[provider] ?? provider;
