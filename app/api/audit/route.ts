import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { json, options } from "@/lib/http";

export const OPTIONS = options;

export async function GET(req: Request) {
  const { error } = await requireUser(req, ["admin"]);
  if (error) return error;

  const rows = await prisma.auditLog.findMany({
    include: { user: { select: { username: true, role: true } } },
    orderBy: { id: "desc" },
    take: 200,
  });

  const saleIds = rows.filter((r) => r.entity === "sale" && r.entityId).map((r) => r.entityId!);
  const poIds = rows.filter((r) => r.entity === "purchase_order" && r.entityId).map((r) => r.entityId!);
  const prodIds = rows.filter((r) => r.entity === "product" && r.entityId).map((r) => r.entityId!);
  const retIds = rows.filter((r) => r.entity === "supplier_return" && r.entityId).map((r) => r.entityId!);
  const stockTxIds = rows.filter((r) => r.entity === "stock_tx" && r.entityId).map((r) => r.entityId!);

  const [sales, pos, prods, rets, stockRows] = await Promise.all([
    saleIds.length
      ? prisma.sale.findMany({ where: { id: { in: saleIds } }, select: { id: true, invoiceNo: true } })
      : [],
    poIds.length
      ? prisma.purchaseOrder.findMany({ where: { id: { in: poIds } }, select: { id: true, poNo: true } })
      : [],
    prodIds.length
      ? prisma.product.findMany({ where: { id: { in: prodIds } }, select: { id: true, name: true, sku: true } })
      : [],
    retIds.length
      ? prisma.supplierReturn.findMany({
          where: { id: { in: retIds } },
          select: { id: true, createdAt: true, product: { select: { name: true } } },
        })
      : [],
    stockTxIds.length
      ? prisma.stockTx.findMany({
          where: { id: { in: stockTxIds } },
          select: { id: true, refType: true, qtyChange: true, createdAt: true, product: { select: { name: true, sku: true } } },
        })
      : [],
  ]);

  const saleMap = new Map(sales.map((s) => [s.id, s.invoiceNo]));
  const poMap = new Map(pos.map((p) => [p.id, p.poNo]));
  const prodMap = new Map(prods.map((p) => [p.id, p.name]));
  const retMap = new Map(
    rets.map((r) => {
      const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(r.createdAt).replaceAll("-", "");
      const seq = String(r.id % 1000).padStart(3, "0");
      return [r.id, `WK-RT-${d}-${seq} · ${r.product.name}`];
    })
  );
  const stockMap = new Map(stockRows.map((r) => [r.id, r]));
  const allStockRows = await prisma.stockTx.findMany({
    select: { id: true, refType: true, createdAt: true },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  const seqByDay = new Map<string, number>();
  const mutationNo = new Map<number, string>();
  for (const tx of allStockRows) {
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(tx.createdAt).replaceAll("-", "");
    const code = tx.refType === "purchase" ? "KL" : tx.refType === "adjust" ? "OP" : tx.refType === "return" ? "RT" : "M";
    const key = `${code}-${date}`;
    const seq = (seqByDay.get(key) ?? 0) + 1;
    seqByDay.set(key, seq);
    mutationNo.set(tx.id, `WK-${code}-${date}-${String(seq).padStart(3, "0")}`);
  }

  const result = rows.map((r) => {
    let refNo = r.entityId ? `#${r.entityId}` : "";
    if (r.entity === "sale" && r.entityId && saleMap.has(r.entityId)) {
      refNo = saleMap.get(r.entityId) || refNo;
    } else if (r.entity === "purchase_order" && r.entityId && poMap.has(r.entityId)) {
      refNo = poMap.get(r.entityId) || refNo;
    } else if (r.entity === "product" && r.entityId && prodMap.has(r.entityId)) {
      refNo = prodMap.get(r.entityId) || refNo;
    } else if (r.entity === "supplier_return" && r.entityId && retMap.has(r.entityId)) {
      refNo = retMap.get(r.entityId) || refNo;
    } else if (r.entity === "stock_tx" && r.entityId) {
      const tx = stockMap.get(r.entityId);
      refNo = mutationNo.get(r.entityId) ?? refNo;
      if (tx) {
        refNo = `${refNo} · ${tx.product.name} ${tx.qtyChange > 0 ? "+" : ""}${tx.qtyChange}`;
      }
    }
    return {
      ...r,
      refNo,
    };
  });

  return json(result);
}
