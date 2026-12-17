import { prisma } from "@/lib/prisma";
import { Prisma, type PrismaClient, type StockRef } from "@prisma/client";

export async function stockOf(productId: number) {
  const agg = await prisma.stockTx.aggregate({
    where: { productId },
    _sum: { qtyChange: true },
  });
  return agg._sum.qtyChange ?? 0;
}

export async function stockMap(ids: number[]) {
  if (ids.length === 0) return new Map<number, number>();
  const rows = await prisma.stockTx.groupBy({
    by: ["productId"],
    where: { productId: { in: ids } },
    _sum: { qtyChange: true },
  });
  const m = new Map<number, number>();
  for (const r of rows) m.set(r.productId, r._sum.qtyChange ?? 0);
  return m;
}

export async function lockStock(tx: Prisma.TransactionClient, productIds: number[]) {
  for (const productId of [...new Set(productIds)].sort((a, b) => a - b)) {
    const rows = await tx.$queryRaw<{ id: number }[]>(Prisma.sql`SELECT id FROM products WHERE id = ${productId} FOR UPDATE`);
    if (rows.length === 0) throw new Error("PRODUCT_NOT_FOUND");
  }
  const rows = await tx.stockTx.groupBy({
    by: ["productId"],
    where: { productId: { in: productIds } },
    _sum: { qtyChange: true },
  });
  return new Map(rows.map((row) => [row.productId, row._sum.qtyChange ?? 0]));
}

export async function recordStockChange(
  tx: Prisma.TransactionClient,
  productId: number,
  qtyChange: number,
  refType: StockRef,
  refId?: number,
) {
  const stocks = await lockStock(tx, [productId]);
  const nextStock = (stocks.get(productId) ?? 0) + qtyChange;
  if (nextStock < 0) throw new Error("INSUFFICIENT_STOCK");
  const row = await tx.stockTx.create({
    data: { productId, qtyChange, refType, refId: refId ?? null },
  });
  await tx.product.update({ where: { id: productId }, data: { stock: nextStock } });
  return row;
}

export async function addStock(productId: number, qtyChange: number, refType: StockRef, refId?: number) {
  return prisma.$transaction((tx) => recordStockChange(tx, productId, qtyChange, refType, refId));
}
