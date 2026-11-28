import "server-only";
import { getSetting, setSetting } from "./db";
import { DEFAULT_SHIPPING, type ShippingSettings } from "./shippingMethods";

export function shippingSettings(): ShippingSettings {
  const saved = getSetting<Partial<ShippingSettings>>("shipping", {});
  return { ...DEFAULT_SHIPPING, ...saved, methods: saved.methods?.length ? saved.methods : DEFAULT_SHIPPING.methods };
}
export const saveShippingSettings = (s: ShippingSettings) => setSetting("shipping", s);
