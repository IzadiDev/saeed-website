import "server-only";
import { eventsSince, lastEventId, monitorStats } from "@/lib/db";

export type MonitorEvent = { id: number; type: string; value: string | null; note: string | null; actor: string; at: string;
  order: { id: string; name: string; total: number; provider: string; status: string; torob: boolean; member: boolean } };

export function monitorSnapshot(after: number) {
  const events: MonitorEvent[] = eventsSince(after, after ? 100 : 40).map((e) => ({
    id: e.id, type: e.type, value: e.value, note: e.note, actor: e.actor, at: e.createdAt,
    order: { id: e.order.id, name: e.order.customer.name, total: e.order.total, provider: e.order.provider, status: e.order.status, torob: !!e.order.torobClid, member: !!e.order.customerId },
  }));
  return { lastId: lastEventId(), events, stats: monitorStats(), serverTime: new Date().toISOString() };
}
