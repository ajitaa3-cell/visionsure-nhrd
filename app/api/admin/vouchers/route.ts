import { requireAdmin } from "@/lib/admin";
import { query } from "@/lib/db";
import { body, handle } from "@/lib/http";

export const dynamic = "force-dynamic";

/** Paste voucher codes (one per line, or comma-separated). Duplicates are ignored. */
export async function POST(req: Request) {
  return handle(async () => {
    await requireAdmin();
    const { codes } = await body<{ codes: string }>(req);
    const list = [...new Set(String(codes || "").split(/[\s,;]+/).map((c) => c.trim()).filter(Boolean))].slice(0, 5000);
    let added = 0;
    for (const code of list) {
      const r = await query(`INSERT INTO vouchers (code) VALUES ($1) ON CONFLICT DO NOTHING RETURNING code`, [code.slice(0, 80)]);
      added += r.length;
    }
    return { added, skipped: list.length - added };
  });
}
