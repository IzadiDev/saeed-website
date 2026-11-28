import { adminBase, requireAdmin } from "@/lib/admin/auth";
import { Shell } from "../Shell";
import { monitorSnapshot } from "./data";
import { Live } from "./Live";

export default async function Monitor() {
  await requireAdmin();
  return (
    <Shell active="/monitor" title="پایش زنده سفارش‌ها">
      <Live base={adminBase()} initial={monitorSnapshot(0)} />
    </Shell>
  );
}
