import { prisma } from "@/lib/prisma";
import { audit, requireUser } from "@/lib/auth";
import { fail, json, money, options, readJson } from "@/lib/http";
import { lockStock, recordStockChange } from "@/lib/stock";
import type { PoStatus } from "@prisma/client";

export const OPTIONS = options;

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { error, user } = await requireUser(req, ["admin", "gudang"]);
  if (error) return error;
  const id = Number((await ctx.params).id);
  const b = await readJson<{ status?: PoStatus; payAmount?: number }>(req);
  const po = await prisma.purchaseOrder.findUnique({ where: { id }, include: { items: true } });
  if (!po) return fail("PO tidak ada", 404);

  if (b.payAmount != null) {
    if (po.status !== "received") return fail("Hanya PO diterima yang bisa dibayar");
    const paid = money(po.paidAmount) + Number(b.payAmount);
    const updated = await prisma.purchaseOrder.update({
      where: { id },
      data: { paidAmount: Math.min(paid, money(po.totalAmount)) },
    });
    await audit(user!.id, "pay", "purchase_order", id);
    return json({ ...updated, totalAmount: money(updated.totalAmount), paidAmount: money(updated.paidAmount) });
  }

  if (!b.status) return fail("status wajib");
  if (po.status === "received" || po.status === "canceled") return fail("PO sudah final");

  if (b.status === "received") {
    if (user!.role === "kasir") return fail("Forbidden", 403);
    try {
      const updated = await prisma.$transaction(async (tx) => {
        const claim = await tx.purchaseOrder.updateMany({
          where: { id, status: { notIn: ["received", "canceled"] } },
          data: { status: "received" },
        });
        if (claim.count !== 1) throw new Error("PO_FINAL");
        const u = await tx.purchaseOrder.findUniqueOrThrow({ where: { id } });
        await lockStock(tx, po.items.map((item) => item.productId));
        for (const it of po.items) {
          await recordStockChange(tx, it.productId, it.qty, "purchase", id);
          await tx.product.update({ where: { id: it.productId }, data: { costPrice: it.unitPrice } });
        }
        return u;
      });
      await audit(user!.id, "receive", "purchase_order", id);
      return json({ ...updated, totalAmount: money(updated.totalAmount) });
    } catch (e) {
      if (e instanceof Error && e.message === "PO_FINAL") return fail("PO sudah final", 409);
      throw e;
    }
  }

  const updated = await prisma.purchaseOrder.update({ where: { id }, data: { status: b.status } });
  await audit(user!.id, "update", "purchase_order", id);
  return json({ ...updated, totalAmount: money(updated.totalAmount) });
}
