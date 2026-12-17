import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { json, options } from "@/lib/http";

export const OPTIONS = options;

export async function GET(req: Request) {
  const { error } = await requireUser(req, ["gudang", "admin"]);
  if (error) return error;
  
  const productId = Number(new URL(req.url).searchParams.get("productId"));
  const rows = await prisma.stockTx.findMany({
    include: { product: { select: { name: true, sku: true } } },
    orderBy: { createdAt: "desc" },
  });
  const saleIds = rows.filter((r) => r.refType === "sale" && r.refId != null).map((r) => r.refId!);
  const poIds = rows.filter((r) => r.refType === "purchase" && r.refId != null).map((r) => r.refId!);
  const [sales, orders] = await Promise.all([
    prisma.sale.findMany({ where: { id: { in: saleIds } }, select: { id: true, invoiceNo: true } }),
    prisma.purchaseOrder.findMany({ where: { id: { in: poIds } }, select: { id: true, poNo: true } }),
  ]);
  const invoiceById = new Map(sales.map((s) => [s.id, s.invoiceNo]));
  const poById = new Map(orders.map((p) => [p.id, p.poNo]));
  const seqByDay = new Map<string, number>();
  const mutationNoById = new Map<number, string>();
  for (const row of [...rows].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.id - b.id,
  )) {
    const date = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(row.createdAt).replaceAll("-", "");
    const prefix = row.refType === "purchase" ? "KL" : row.refType === "adjust" ? "OP" : row.refType === "return" ? "RT" : "M";
    const key = `${prefix}-${date}`;
    const seq = (seqByDay.get(key) ?? 0) + 1;
    seqByDay.set(key, seq);
    mutationNoById.set(row.id, `WK-${prefix}-${date}-${String(seq).padStart(3, "0")}`);
  }

  return json({
    history: rows.filter((r) => !productId || r.productId === productId).map((r) => ({
      id: r.id,
      mutationNo: mutationNoById.get(r.id),
      qtyChange: r.qtyChange,
      refType: r.refType,
      refId: r.refId,
      invoiceNo: r.refType === "sale" && r.refId != null ? invoiceById.get(r.refId) ?? null : null,
      poNo: r.refType === "purchase" && r.refId != null ? poById.get(r.refId) ?? null : null,
      createdAt: r.createdAt,
      product: r.product,
    })),
  });
}
