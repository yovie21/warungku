import { prisma } from "@/lib/prisma";
import { audit, requireUser } from "@/lib/auth";
import { fail, json, options, readJson } from "@/lib/http";
import { recordStockChange, stockOf } from "@/lib/stock";
import { Prisma } from "@prisma/client";

export const OPTIONS = options;

export async function POST(req: Request) {
  const { error, user } = await requireUser(req, ["gudang", "admin"]);
  if (error) return error;
  const b = await readJson<{ productId?: number; qtyChange?: number; note?: string; unitCost?: number; salePrice?: number }>(req);
  if (!Number.isInteger(b.productId) || !Number.isInteger(b.qtyChange) || b.qtyChange === 0) {
    return fail("productId + qtyChange valid wajib");
  }
  if (b.unitCost != null && (!Number.isFinite(b.unitCost) || b.unitCost <= 0 || b.qtyChange! <= 0)) {
    return fail("Kulakan harus menambah stok dan harga beli harus lebih dari 0");
  }
  if (b.unitCost != null && (!Number.isFinite(b.salePrice) || b.salePrice! <= 0)) {
    return fail("Harga jual wajib lebih dari 0 saat kulakan");
  }
  const p = await prisma.product.findUnique({ where: { id: b.productId } });
  if (!p) return fail("Produk tidak ada", 404);
  const isPurchase = b.unitCost != null;
  let tx;
  try {
    tx = await prisma.$transaction(async (db) => {
      const row = await recordStockChange(db, p.id, b.qtyChange!, isPurchase ? "purchase" : "adjust");
      if (isPurchase) {
        await db.product.update({
          where: { id: p.id },
          data: {
            costPrice: b.unitCost,
            price: new Prisma.Decimal(b.salePrice!),
          },
        });
      }
      return row;
    });
  } catch (e) {
    if (e instanceof Error && e.message === "INSUFFICIENT_STOCK") return fail("Stok tidak boleh negatif");
    throw e;
  }
  await audit(user!.id, isPurchase ? "purchase" : "adjust", "stock_tx", tx.id);
  return json({ tx, stock: await stockOf(p.id) });
}
