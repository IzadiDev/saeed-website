import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getOrder } from "@/lib/db";
import { toman } from "@/lib/format";
import { mockProvider, mockSign } from "@/lib/payments/mock";

/* A stand-in for a bank gateway page — only available when the mock provider is enabled. */
export const metadata: Metadata = { title: "درگاه آزمایشی", robots: { index: false } };
export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ order?: string; token?: string; callback?: string }> };

export default async function MockGateway(props: Props) {
  if (!mockProvider.configured()) notFound();
  const { order: id = "", token = "" } = await props.searchParams;
  const order = getOrder(id);
  if (!order || order.paymentToken !== token || order.status !== "pending") notFound();
  const base = `/api/payment/mock/callback?order=${encodeURIComponent(order.id)}`;
  return (
    <main className="mock-gw">
      <div className="mock-card">
        <p className="mock-badge">درگاه آزمایشی — هیچ مبلغی کسر نمی‌شود</p>
        <h1>پرداخت اینترنتی</h1>
        <dl><div><dt>پذیرنده</dt><dd>فروشگاه سامر اسکین</dd></div><div><dt>شماره سفارش</dt><dd dir="ltr">{order.id}</dd></div><div><dt>مبلغ</dt><dd>{toman(order.total)}</dd></div></dl>
        <div className="mock-card-num" dir="ltr">6037 •••• •••• 1234</div>
        <a className="btn btn-gold block" href={`${base}&state=OK&sig=${mockSign(order.id, token)}`}>پرداخت موفق</a>
        <a className="btn btn-ghost block" href={`${base}&state=CANCELLED`}>انصراف از پرداخت</a>
      </div>
    </main>
  );
}
