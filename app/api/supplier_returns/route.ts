import { prisma } from "@/lib/prisma";
import { audit, requireUser } from "@/lib/auth";
import { fail, json, money, options, readJson } from "@/lib/http";
import { lockStock, recordStockChange, stockOf } from "@/lib/stock";

export const OPTIONS = options;

export async function GET(req: Request) {
  const { error } = await requireUser(req, ["gudang", "admin"]);
  if (error) return error;

  const rows = await prisma.supplierReturn.findMany({
    include: {
      supplier: { select: { id: true, name: true } },
      product: { select: { id: true, name: true, sku: true, costPrice: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return json(
    rows.map((r) => ({
      ...r,
      product: r.product ? { ...r.product, costPrice: money(r.product.costPrice) } : null,
    }))
  );
}

export async function POST(req: Request) {
  const { error, user } = await requireUser(req, ["gudang", "admin"]);
  if (error) return error;

  const b = await readJson<{
    supplierId?: number;
    productId?: number;
    qty?: number;
    reason?: string;
    deductDebt?: boolean;
  }>(req);

  if (!b.supplierId || !b.productId || !b.qty || b.qty <= 0) {
    return fail("supplierId, productId, dan qty valid wajib diisi");
  }

  const supplier = await prisma.supplier.findUnique({ where: { id: b.supplierId } });
  if (!supplier) {
    return fail("Supplier tidak ditemukan", 404);
  }

  const p = await prisma.product.findUnique({ where: { id: b.productId } });
  if (!p) return fail("Produk tidak ditemukan", 404);

  const currentStock = await stockOf(b.productId);
  if (b.qty > currentStock) {
    return fail(`Jumlah retur (${b.qty}) melebihi stok yang tersedia (${currentStock})`, 400);
  }

  let ret;
  try {
    ret = await prisma.$transaction(async (tx) => {
      await lockStock(tx, [b.productId!]);
      const created = await tx.supplierReturn.create({
        data: {
          supplierId: supplier!.id,
          productId: b.productId!,
          qty: b.qty!,
          reason: b.reason?.trim() ?? "Retur barang rusak/cacat",
          deductDebt: b.deductDebt ?? true,
        },
        include: {
          supplier: { select: { name: true } },
          product: { select: { name: true } },
        },
      });
      await recordStockChange(tx, b.productId!, -b.qty!, "return", created.id);
      return created;
    });
  } catch (e) {
    if (e instanceof Error && e.message === "INSUFFICIENT_STOCK") {
      return fail("Stok berubah sebelum retur tersimpan. Muat ulang lalu coba lagi.", 409);
    }
    throw e;
  }

  await audit(user!.id, "create", "supplier_return", ret.id);
  return json(ret);
}
