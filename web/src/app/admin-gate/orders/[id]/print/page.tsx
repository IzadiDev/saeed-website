import Link from "next/link";
import { notFound } from "next/navigation";
import { Invoice, ShippingLabel } from "@/components/Invoice";
import { PrintButton } from "@/components/PrintButton";
import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { getOrder } from "@/lib/db";
import "@/app/pages.css";

export default async function PrintOrder(props: { params: Promise<{ id: string }>; searchParams: Promise<{ what?: string }> }) {
  await requireAdmin();
  const o = getOrder((await props.params).id);
  if (!o) notFound();
  const what = (await props.searchParams).what === "label" ? "label" : "invoice";
  return (
    <main className="print-page adm-print">
      <div className="no-print adm-print-bar">
        <Link className="adm-btn" href={`${adminBase()}/orders/${o.id}`}>بازگشت</Link>
        <Link className={`adm-btn ${what === "invoice" ? "primary" : ""}`} href={`?what=invoice`}>فاکتور</Link>
        <Link className={`adm-btn ${what === "label" ? "primary" : ""}`} href={`?what=label`}>برچسب پستی</Link>
        <PrintButton />
      </div>
      {what === "label" ? <ShippingLabel order={o} /> : <Invoice order={o} />}
    </main>
  );
}
