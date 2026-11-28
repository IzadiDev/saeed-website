import type { Metadata } from "next";
import { Packs } from "@/components/Sections";

export const metadata: Metadata = { title: "پکیج‌های ویژه", description: "پکیج‌های کامل مراقبت از پوست و مو با قیمت کمتر از خرید جداگانه.", alternates: { canonical: "/packs" } };
export default function PacksPage() {
  return <main className="page" style={{ paddingTop: 60 }}><Packs asPage /></main>;
}
