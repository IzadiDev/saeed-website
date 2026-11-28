import type { Metadata } from "next";
import { Checkout, type ClubInfo } from "@/components/Checkout";
import { currentCustomer } from "@/lib/customers";
import { balance, loyaltySettings } from "@/lib/loyalty";
import { shippingSettings } from "@/lib/shippingSettings";

export const metadata: Metadata = { title: "تکمیل خرید", robots: { index: false } };
export default async function CheckoutPage() {
  const c = await currentCustomer();
  const s = loyaltySettings();
  const club: ClubInfo | null = !s.enabled ? null : {
    loggedIn: !!c, verified: !!c?.verified,
    available: c?.verified ? balance(c.id, c.phone).available : 0,
    earnPer: s.earnPer, pointValue: s.pointValue, minRedeem: s.minRedeem, maxPercent: s.maxPercent,
  };
  return <Checkout ship={shippingSettings()} club={club} customer={c ? { name: c.name, phone: c.phone, province: c.address?.province ?? "", city: c.address?.city ?? "", address: c.address?.address ?? "", postalCode: c.address?.postalCode ?? "" } : null} />;
}
