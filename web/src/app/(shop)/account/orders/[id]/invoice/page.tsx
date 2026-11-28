import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Invoice } from "@/components/Invoice";
import { currentCustomer } from "@/lib/customers";
import { getOrder } from "@/lib/db";

export const metadata: Metadata = { title: "فاکتور", robots: { index: false } };

export default async function CustomerInvoice(props: { params: Promise<{ id: string }> }) {
  const c = await currentCustomer();
  if (!c) redirect("/account/login");
  const o = getOrder((await props.params).id);
  if (!o || o.status === "pending" || o.status === "failed" || !(o.customerId === c.id || (c.verified && o.customer.phone === c.phone))) notFound();
  return (
    <main className="page print-page">
      <nav className="crumbs no-print"><Link href={`/account/orders/${o.id}`}>← بازگشت به سفارش</Link></nav>
      <Invoice order={o} />
    </main>
  );
}
